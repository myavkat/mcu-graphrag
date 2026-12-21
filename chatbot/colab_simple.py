# %% Setup and model
import json
import logging
import os
import re
import time
import requests
import pandas as pd
from google.colab import userdata
from neo4j import GraphDatabase, READ_ACCESS

logging.getLogger('neo4j.notifications').setLevel(logging.ERROR)  # hide harmless "label does not exist" warnings

MODEL = 'nvidia/nemotron-3.5-super-vl:free'
PROMPT_VERSION = 'final-v3'
MAX_ATTEMPTS = 2           # HTTP attempts per LLM request (first try + one retry)
ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions'
RESULTS_FILE = 'chatbot_results.json'
API_KEY = userdata.get('OPENROUTER_API_KEY')
driver = GraphDatabase.driver(
    userdata.get('NEO4J_URI'),
    auth=(userdata.get('NEO4J_USERNAME'), userdata.get('NEO4J_PASSWORD')),
)
DATABASE = userdata.get('NEO4J_DATABASE')
results = json.load(open(RESULTS_FILE, encoding='utf-8')) if os.path.exists(RESULTS_FILE) else {}
# %% Text2Cypher and grounded answer
QUOTA_BLOCKED = False  # set to True after a daily-quota error; set it back to False to try again


def call_model(system, user, stage, log):
    """One OpenRouter request (at most MAX_ATTEMPTS). Every HTTP attempt is appended to `log`, failed ones included."""
    global QUOTA_BLOCKED
    if QUOTA_BLOCKED:
        raise RuntimeError('Daily OpenRouter quota is exhausted; no request was sent. Set QUOTA_BLOCKED = False to try again.')
    last = ''
    for attempt in range(MAX_ATTEMPTS):
        entry = {'stage': stage, 'ok': False, 'http': None, 'actual_model': None, 'usage': {}}
        log.append(entry)
        wait = 5
        try:
            response = requests.post(
                ENDPOINT, headers={'Authorization': 'Bearer ' + API_KEY},
                json={'model': MODEL, 'temperature': 0,
                      'messages': [{'role': 'system', 'content': system}, {'role': 'user', 'content': user}]},
                timeout=120)
        except requests.RequestException as error:
            entry['http'] = last = type(error).__name__
        else:
            entry['http'] = response.status_code
            try:
                data = response.json()
            except ValueError:
                data = {}
            entry.update(actual_model=data.get('model'), usage=data.get('usage') or {})
            error = data.get('error') or ({} if response.ok else {'message': response.text[:200]})
            if response.ok and not error:
                choice = (data.get('choices') or [{}])[0]
                text = re.sub(r'<think>[\s\S]*?</think>', '', choice.get('message', {}).get('content') or '').strip()
                if choice.get('finish_reason') == 'length':
                    raise RuntimeError(f'The {stage} output was cut off by the provider\'s own token limit; the request is not repeated automatically.')
                if text:
                    entry['ok'] = True
                    return text
                error = {'message': 'empty answer'}
            last = f"HTTP {response.status_code}: {str(error.get('message', error))[:200]}"
            if 'per-day' in last.lower() or 'per day' in last.lower():
                QUOTA_BLOCKED = True
                raise RuntimeError('OpenRouter daily free quota exhausted; no more requests will be sent. ' + last)
            if response.status_code in (400, 401, 402, 403, 404):
                raise RuntimeError('OpenRouter request rejected. ' + last)
            wait = min(float(response.headers.get('Retry-After') or wait), 30)
        if attempt < MAX_ATTEMPTS - 1:
            print(f'  [{last}] retrying in {wait:.0f}s', flush=True)
            time.sleep(wait)
    raise RuntimeError(f'OpenRouter failed after {MAX_ATTEMPTS} attempts. ' + last)


def read_query(cypher, max_rows=100):
    cypher = clean_cypher(cypher)
    masked = re.sub(r"'(?:\\.|''|[^'\\])*'|\"(?:\\.|\"\"|[^\"\\])*\"|`(?:``|[^`])*`|/\*[\s\S]*?\*/|//[^\n]*", ' ', cypher)
    if (not re.match(r'^MATCH\b', masked.strip(), re.I) or ';' in masked
            or re.search(r'\b(CREATE|MERGE|SET|DELETE|DETACH|REMOVE|DROP|ALTER|CALL|LOAD|USE|FOREACH|INSERT)\b', masked, re.I)):
        raise ValueError('Expected a single read-only MATCH query.')
    for body in re.findall(r'\[([^\]]*)\]', masked):
        if '*' in body:
            bound = re.search(r'\*\s*(\d*)\s*(?:\.\.\s*(\d*))?\s*$', body)
            upper = (bound.group(2) if '..' in bound.group(0) else bound.group(1)) if bound else ''
            if not upper or int(upper) > 5:
                raise ValueError('Paths must have an explicit upper bound of at most 5.')
    with driver.session(database=DATABASE, default_access_mode=READ_ACCESS) as session:
        with session.begin_transaction(timeout=20) as tx:
            if tx.run('EXPLAIN ' + cypher).consume().query_type != 'r':
                raise ValueError('Neo4j rejected the query as non-read-only.')
            rows = []
            for record in tx.run(cypher):
                rows.append(record.data())
                if len(rows) > max_rows:
                    raise ValueError(f'More than {max_rows} rows. Aggregate with count()/collect() or narrow the query.')
            return rows


def clean_cypher(text):
    """Take the Cypher out of a fenced block (anywhere in the reply), drop <think> blocks, ';' and DOMAIN_RELS."""
    text = re.sub(r'<think>[\s\S]*?</think>', '', text)
    fenced = re.search(r'```(?:cypher)?\s*([\s\S]*?)```', text, re.I)
    text = (fenced.group(1) if fenced else text).strip().rstrip(';').strip()
    return text.replace('DOMAIN_RELS', DOMAIN_RELS)


# Entity catalog: read once, then only the entities mentioned in the question are sent to the LLM.
CATALOG = read_query('MATCH (n) WHERE n.name IS NOT NULL AND any(l IN labels(n) WHERE l IN '
                     + json.dumps(LABELS) + ') RETURN n.name AS name, [l IN labels(n) WHERE l IN '
                     + json.dumps(LABELS) + '] AS labels, n.alias AS alias, n.real_name AS real_name ORDER BY name', max_rows=2000)


def pick_entities(question, limit=25):
    """Entities whose name/alias/real_name occurs in the question (+ capitalised leftover words, e.g. 'Stark')."""
    q = question.lower()
    terms = lambda e: [t for t in (e['name'], e['alias'], e['real_name']) if isinstance(t, str) and len(t) > 1]
    found = [e for e in CATALOG if any(re.search(r'(?<!\w)' + re.escape(t.lower()) + r'(?!\w)', q) for t in terms(e))]
    covered = ' '.join(t.lower() for e in found for t in terms(e))
    question_words = {'who', 'what', 'which', 'how', 'when', 'where', 'why', 'does', 'do', 'did',
                      'is', 'are', 'was', 'were', 'has', 'have', 'had', 'can', 'could', 'list', 'name'}
    words = [re.sub(r"'s$", '', w).lower()
             for i, w in enumerate(re.findall(r"[A-Za-z][\w'-]*", question))
             if w[0].isupper() and len(w) > 2 and not (i == 0 and w.lower() in question_words)]
    words = [w for w in words if w not in covered]
    found += [e for e in CATALOG if e not in found and any(w in re.split(r'[\s:]+', t.lower()) for t in terms(e) for w in words)]
    return found[:limit] if found else CATALOG


def entity_lines(entities):
    return '\n'.join(e['name'] + ' | ' + ','.join(e['labels'])
                     + (' | ' + '; '.join(x for x in (e['alias'], e['real_name']) if x) if e['alias'] or e['real_name'] else '')
                     for e in entities)


def evidence_text(rows):
    seen, unique = set(), []
    for row in rows:
        key = json.dumps(row, sort_keys=True, default=str)
        if key not in seen:
            seen.add(key)
            unique.append({k: v for k, v in row.items() if v is not None})
    return json.dumps(unique, ensure_ascii=False, separators=(',', ':'), default=str)


def ask(question, question_id=None, force=False):
    key = question_id or 'custom_' + str(len(results) + 1)
    prev = results.get(key) if question_id and not force else None
    if prev and not (prev.get('question') == question and prev.get('requested_model') == MODEL
                     and prev.get('prompt_version') == PROMPT_VERSION):
        prev = None  # different question, model or prompt version: never reuse it
    resume = bool(prev and prev.get('rows_ready'))  # Cypher already succeeded; only the answer is missing
    started = time.perf_counter()
    result = prev if resume else {'question': question, 'requested_model': MODEL, 'cypher': '',
                                  'prompt_version': PROMPT_VERSION, 'rows': [], 'rows_ready': False, 'answer': '',
                                  'status': 'error', 'attempts': [], 'calls': [], 'duration_ms': 0}
    result.pop('error', None)
    print('Question:', question, '\nModel:', MODEL, flush=True)
    try:
        if resume:
            print('\nResuming: the earlier Cypher result is reused, only the answer step runs.')
        else:
            entities = pick_entities(question)
            user = 'Entities (data): name | labels | alias; real_name\n' + entity_lines(entities) + '\n\nQuestion: ' + question
            result['entities'] = [e['name'] for e in entities]
            feedback, rows, failure = '', None, ''
            for attempt in range(2):
                rows = None  # a failed attempt must never leave an older result behind
                cypher = clean_cypher(call_model(SCHEMA + CYPHER_RULES, user + feedback, 'cypher', result['calls']))
                result['cypher'] = cypher
                print('\nCypher:\n' + cypher, flush=True)
                try:
                    rows = read_query(cypher)
                    result['attempts'].append({'cypher': cypher, 'row_count': len(rows)})
                    if rows:
                        break
                    feedback = '\nThe previous query returned no rows. Check names, labels and direction; keep the original question.'
                except Exception as error:
                    failure = (str(error).splitlines() or [type(error).__name__])[0][:250]
                    result['attempts'].append({'cypher': cypher, 'error': failure})
                    feedback = '\nPrevious query failed: ' + cypher + '\nError: ' + failure + '\nFix it without changing the question.'
            if rows is None:
                raise RuntimeError('Query validation/execution failed: ' + failure)
            result.update(rows=rows, rows_ready=True)
        print('\nNeo4j result:\n' + json.dumps(result['rows'], indent=2, ensure_ascii=False, default=str), flush=True)
        answer = call_model(ANSWER_RULES, 'Question: ' + question + '\nEvidence: ' + evidence_text(result['rows']),
                            'answer', result['calls'])
        result.update(answer=answer, status='ok')
        print('\nAnswer:', answer)
    except Exception as error:
        result['error'] = str(error) if isinstance(error, (RuntimeError, ValueError)) else type(error).__name__
        print('\nError:', result['error'])
    result['duration_ms'] += round((time.perf_counter() - started) * 1000)
    for name in ('prompt', 'completion'):
        result[name + '_tokens'] = sum(c['usage'].get(name + '_tokens') or 0 for c in result['calls'])
    print(f"\nAPI requests: {len(result['calls'])} (incl. failed) | prompt tokens: {result['prompt_tokens']} | "
          f"completion tokens: {result['completion_tokens']} | {result['duration_ms'] / 1000:.1f}s")
    results[key] = result
    with open(RESULTS_FILE, 'w', encoding='utf-8') as handle:
        json.dump(results, handle, indent=2, ensure_ascii=False, default=str)
# %% Evaluation table
# Gold answers are only used here; they are never passed to ask() or the LLM.
CORRECT = {f"Q{i}": 1 for i in range(1, 16)}
CAUSE = {}
valid = {k: r for k, r in results.items() if r.get('prompt_version') == PROMPT_VERSION and r.get('requested_model') == MODEL}
if len(valid) < len(results):
    print('Ignored results from another model/prompt version:', sorted(set(results) - set(valid)))
rows = []
for case in GOLD:
    run = valid.get(case['id'], {})
    rows.append({'id': case['id'], 'type': case['type'], 'question': run.get('question', ''),
                 'gold_answer': case['gold_answer'], 'chatbot_answer': run.get('answer', ''),
                 'status': run.get('status', 'not_run'), 'calls': len(run.get('calls', [])),
                 'prompt_tokens': run.get('prompt_tokens'), 'completion_tokens': run.get('completion_tokens'),
                 'duration_ms': run.get('duration_ms'), 'correct': CORRECT.get(case['id']),
                 'cause': CAUSE.get(case['id'], run.get('error', ''))})
table = pd.DataFrame(rows)
display(table)
table.to_csv('evaluation_results.csv', index=False)
print('Total:', int(table['calls'].sum()), 'calls,', int(table['prompt_tokens'].sum()), 'prompt tokens,', int(table['completion_tokens'].sum()), 'completion tokens')
if not all(case['id'] in valid and case['id'] in CORRECT for case in GOLD):
    print('Accuracy pending: run and review all 15 questions first.')
elif any(CORRECT[c['id']] not in (0, 1) for c in GOLD):
    print('Use only 0 or 1 for correct.')
elif any(CORRECT[c['id']] == 0 and not rows[i]['cause'] for i, c in enumerate(GOLD)):
    print('Explain every wrong answer in CAUSE.')
elif any(valid[c['id']]['status'] != 'ok' and CORRECT[c['id']] == 1 for c in GOLD):
    print('Failed calls cannot be scored correct.')
else:
    print(f"Accuracy: {sum(CORRECT[c['id']] for c in GOLD)}/15 = {sum(CORRECT[c['id']] for c in GOLD) / 15:.1%}")
    display(table.groupby('type')['correct'].agg(['sum', 'count', 'mean']))