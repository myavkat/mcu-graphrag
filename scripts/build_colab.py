"""Prepare an output-free copy of the canonical notebook without executing cells."""
import argparse
import ast
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "MCU_GraphRAG_final.ipynb"

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "output/MCU_GraphRAG_final_clean.ipynb")
    args = parser.parse_args()
    if args.output.resolve() == SOURCE.resolve():
        parser.error("The output must not overwrite the canonical notebook.")
    notebook = json.loads(SOURCE.read_text(encoding="utf-8"))
    for cell in notebook["cells"]:
        if cell["cell_type"] != "code":
            continue
        cell["outputs"] = []
        cell["execution_count"] = None
        cell.pop("execution", None)
        cell["metadata"].pop("executionInfo", None)
        cell["metadata"].pop("execution", None)
        source = "".join(cell["source"])
        if "CORRECT =" in source and "CAUSE =" in source:
            lines = source.splitlines(keepends=True)
            assignments = []
            for node in ast.parse(source).body:
                if isinstance(node, ast.Assign):
                    for target in node.targets:
                        if isinstance(target, ast.Name) and target.id in ("CORRECT", "CAUSE"):
                            assignments.append((node.lineno - 1, node.end_lineno, target.id))
            for start, end, name in sorted(assignments, reverse=True):
                lines[start:end] = [name + " = {}\n"]
            cell["source"] = lines
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(notebook, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print("Prepared:", args.output)
    print("Canonical notebook and its outputs were not changed. No cells were executed.")

if __name__ == "__main__":
    main()
