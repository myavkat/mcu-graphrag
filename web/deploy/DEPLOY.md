# VPS deployment

Run `assignment-4/web` as a bare Node process under systemd, behind Nginx or
Caddy. Target: Ubuntu 22.04 or 24.04, Node 22.23.4 or newer, 512 MB RAM and
1 vCPU. Astro 7 requires Node 22.23.4 or newer.

| Item | Path |
| --- | --- |
| Application root | `/opt/shield-graphrag` |
| Environment file | `/opt/shield-graphrag/.env` |
| systemd unit | `/etc/systemd/system/shield-graphrag.service` |
| Node listener | `127.0.0.1:4321` |

Replace `shield-graphrag.example.com` with your domain. Keep port 4321 closed
to the internet and let only the reverse proxy reach it.

## 1. Prerequisites

- A DNS A/AAAA record for the domain points at the VPS.
- Node 22.23.4 or newer and npm.
- A reachable Neo4j instance. AuraDB uses outbound TLS on 443.
- Nginx or Caddy, not both, on ports 80 and 443.

Install Node from NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version    # v22.23.4 or newer
```

If `command -v node` is not `/usr/bin/node`, update `ExecStart` in the unit.

## 2. Service account

```bash
sudo useradd --system --no-create-home --home-dir /opt/shield-graphrag \
  --shell /usr/sbin/nologin shield-graphrag
sudo install -d -o shield-graphrag -g shield-graphrag -m 750 /opt/shield-graphrag
```

The application files are installed in section 5. The account owns the
application directory so it can run `npm ci`. The unit grants read-only access
at runtime.

## 3. Neo4j read-only user

Do not use the `neo4j` admin account. As an admin in Neo4j Browser or
`cypher-shell`, create a dedicated reader:

```cypher
CREATE USER shield_reader SET PASSWORD '<strong-password>' CHANGE NOT REQUIRED;
GRANT ROLE reader TO shield_reader;
```

The built-in `reader` role permits `MATCH` and `EXPLAIN`, and blocks writes.
Test the account before using it in the app:

```bash
cypher-shell -a 'neo4j+s://<instance>' -u shield_reader -p '<strong-password>' \
  'MATCH (n) RETURN count(n) AS nodes;'
```

On AuraDB, use the Aura console to create a read-only user if your plan
supports it. Never put admin credentials in `.env`.

## 4. Environment file

Create the file, fill in the values, then lock it down:

```bash
sudo install -m 600 -o shield-graphrag -g shield-graphrag /dev/null \
  /opt/shield-graphrag/.env
sudo -u shield-graphrag nano /opt/shield-graphrag/.env
```

```dotenv
NEO4J_URI=neo4j+s://<instance>
NEO4J_USERNAME=shield_reader
NEO4J_PASSWORD=<strong-password>
NEO4J_DATABASE=neo4j
OPENROUTER_API_KEY=<key>
OPENROUTER_MODEL=<model>
SITE_URL=https://shield-graphrag.example.com
TRUST_PROXY=true
ALLOWED_ORIGINS=https://shield-graphrag.example.com
# Optional rate-limit overrides (defaults shown):
# CHAT_RATE_LIMIT_PER_MIN=5
# CHAT_RATE_LIMIT_PER_HOUR=30
# CHAT_MAX_CONCURRENT_PER_IP=2
# CHAT_GLOBAL_RATE_LIMIT_PER_MIN=30
# CHAT_GLOBAL_MAX_CONCURRENT=10
```

The unit loads this file through `EnvironmentFile`. Do not use `export`.
Quote a value only if it contains spaces or `#`.

```bash
sudo chmod 600 /opt/shield-graphrag/.env
sudo stat -c '%a %U:%G %n' /opt/shield-graphrag/.env
# 600 shield-graphrag:shield-graphrag /opt/shield-graphrag/.env
```

## 5. Build and install

Do not run `astro build` on the VPS. The build peaks near 600 MB RSS, which
exceeds the VPS memory. Build on your machine and copy `dist/`.

On your machine, from `assignment-4/web`:

```bash
npm ci
npm run build
test -f dist/server/entry.mjs
rsync -a --delete dist/ deploy/ package.json package-lock.json \
  deploy@vps:/tmp/shield-graphrag/
```

On the VPS:

```bash
sudo systemctl stop shield-graphrag 2>/dev/null || true
sudo -u shield-graphrag rsync -a --delete /tmp/shield-graphrag/dist/ \
  /opt/shield-graphrag/dist/
sudo -u shield-graphrag rsync -a /tmp/shield-graphrag/package.json \
  /tmp/shield-graphrag/package-lock.json /tmp/shield-graphrag/deploy/ \
  /opt/shield-graphrag/
cd /opt/shield-graphrag
sudo -u shield-graphrag env HOME=/opt/shield-graphrag npm ci --omit=dev
test -f /opt/shield-graphrag/dist/server/entry.mjs
```

`npm ci --omit=dev` installs only runtime dependencies. The VPS does not need
`src/`, `public/`, or the Astro config. Build output contains no secrets. The
service reads `.env` at runtime.

### Swap

A 1 GB swap file gives the VPS headroom for `npm ci` and unexpected memory
spikes:

```bash
sudo fallocate -l 1G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swap.conf
sudo sysctl --system
```

Use swap as a safety net, not as the primary build path.

## 6. systemd

```bash
sudo cp /opt/shield-graphrag/deploy/shield-graphrag.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now shield-graphrag
sudo systemctl status shield-graphrag --no-pager
sudo journalctl -u shield-graphrag -n 50 --no-pager
```

Verify the listener and the app directly:

```bash
sudo ss -ltnp | grep 4321
# LISTEN ... 127.0.0.1:4321 ... users:(("node",pid=...))
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4321/
# 200
```

If the listener shows `0.0.0.0:4321` or `[::]:4321`, `HOST` did not take
effect. Fix the environment before opening the proxy.

## 7. Reverse proxy

Install and configure exactly one of the two options.

### Nginx

```bash
sudo apt-get install -y nginx certbot python3-certbot-nginx
sudo certbot certonly --nginx -d shield-graphrag.example.com \
  -m admin@example.com --agree-tos
```

If Certbot cannot match a server block, stop Nginx and use
`certbot certonly --standalone` with the same domain and a pre/post hook that
stops and starts Nginx for renewal.

Install the site, replace the domain and certificate paths, then enable it:

```bash
sudo cp /opt/shield-graphrag/deploy/nginx.conf.example \
  /etc/nginx/sites-available/shield-graphrag.conf
sudo nano /etc/nginx/sites-available/shield-graphrag.conf
sudo ln -sfn /etc/nginx/sites-available/shield-graphrag.conf \
  /etc/nginx/sites-enabled/shield-graphrag.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

`limit_req_zone` is valid in the site file because `sites-enabled` is included
inside the Nginx `http` block. The chat location allows one request per 6
seconds per client IP, with a burst of 3. Excess requests return 429.

### Caddy

Install Caddy from the official repository or your distribution package, then:

```bash
sudo cp /opt/shield-graphrag/deploy/Caddyfile.example /etc/caddy/Caddyfile
sudo nano /etc/caddy/Caddyfile
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Caddy obtains and renews certificates automatically. Application-level per-IP
and global rate limiting still applies on `/api/chat` and the read APIs when
`TRUST_PROXY=true` is set in `.env`. Use Nginx if you also want proxy-level
`limit_req` defense in depth.

## 8. Firewall

```bash
sudo apt-get install -y ufw
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status verbose
```

Do not open 4321. The service binds to loopback, so the proxy is the only
path in. Apply the same rules in the cloud provider firewall. Change the SSH
rule if you use a port other than 22.

## 9. Smoke checks

```bash
# Node is up on loopback
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4321/

# Public response and security headers
curl -sSI https://shield-graphrag.example.com/ \
  | grep -Ei '^(HTTP/|server:|strict-transport-security:|x-content-type-options:|x-frame-options:|referrer-policy:)'
```

Expect `HTTP/2 200` or `HTTP/1.1 200`, no Nginx version in `Server`, and the
configured security headers.

Health check:

```bash
curl -fsS -o /dev/null -w '%{http_code}\n' \
  https://shield-graphrag.example.com/api/health
```

Expected `200` with `{"status":"ok"}`.

SSE streaming:

```bash
curl -sN -X POST https://shield-graphrag.example.com/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"question":"Who is Iron Man?"}'
```

`event: status` lines must arrive before `event: done`, not as one buffered
response. This call uses Neo4j and OpenRouter credits.

Rate limit check (works with both Nginx and Caddy via the app limiter):

```bash
for i in $(seq 1 8); do
  curl -s -o /dev/null -w '%{http_code}\n' -X POST \
    https://shield-graphrag.example.com/api/chat \
    -H 'Content-Type: application/json' -d '{}'
done
```

The first 5 requests return `400` (empty question) and spend the per-IP minute
window, then subsequent requests return `429` with `Retry-After` and
`X-RateLimit-*` headers. Run the loop once.

Confirm that 4321 is not reachable from outside, from another host:

```bash
curl --connect-timeout 3 http://<vps-public-ip>:4321/
# curl: (7) Failed to connect ...   (expected)
```

## 10. Operations

```bash
sudo systemctl restart shield-graphrag
sudo journalctl -u shield-graphrag -f
sudo systemctl reload nginx    # or: sudo systemctl reload caddy
sudo certbot renew --dry-run   # Nginx option; Caddy renews itself
df -h /opt
```

The unit sets `NODE_OPTIONS=--max-old-space-size=96`, `MemoryHigh=192M`,
`MemoryMax=256M`, and `CPUQuota=80%`. Measured RSS on this build is about
86 MB idle and 156 MB at peak under local smoke load (pages, graph, dossier,
and 413/415/403/429 chat requests). `MemoryMax` leaves 256 MB for the OS,
Nginx or Caddy, and SSH.

If the kernel kills the service under load, inspect `journalctl -u
shield-graphrag`, `systemd-cgtop`, and:

```bash
systemctl show shield-graphrag -p MemoryCurrent -p MemoryPeak
```

After a code update, repeat section 5. Stop the unit before `rsync` and
`npm ci`, then start it and run the smoke checks in section 9.
