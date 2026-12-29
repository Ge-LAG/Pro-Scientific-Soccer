# Deploy Pro Scientific Soccer on Hostinger

Pro Scientific Soccer is **a single Node.js application**: it serves the site (files from `dist/`), the API (`/api`)
and real-time WebSocket communication (`/ws`) on **a single port**. No external database is needed:
accounts are stored in a JSON file (`data/lableague.json`).

<a id="prérequis"></a>

## Prerequisites

- Node.js **20 or later** (22 LTS recommended).
- A Hostinger plan capable of running a Node.js application **with WebSocket**:
  - **Hostinger Cloud / Business (Node.js Web App)** — deployment through hPanel;
  - or a **Hostinger VPS** — full control (recommended if you want many players online at once).

> Online play relies on WebSockets, a direct connection between browser and server. The documentation for Hostinger's
> Web and Cloud plans says they are not supported; in practice they work: a two-player match was verified online on
> 29 December 2026 at normal speed. If that changed, solo play against bots would still work: it runs in the browser.

<a id="variables-denvironnement"></a>

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | Listening port (often specified by Hostinger: leave the platform-provided value in place). |
| `HOST` | `0.0.0.0` | Listening interface. |
| `DATA_DIR` | `./data` | Data file directory (must be **persistent** and **backed up**). |
| `DATA_FILE` | `$DATA_DIR/lableague.json` | Full path to the data file (takes priority over `DATA_DIR`). |
| `TRUST_PROXY` | `1` | Number of relays in front of the application, to recover the player's real address from `X-Forwarded-For`: `1` = one proxy (Nginx), `2` = a content delivery network (CDN) followed by a proxy, `0` = none. The log shows the chain seen on the first request, one letter per distinct address (`a a b`), never the addresses themselves. |
| `BACKUP_KEEP` | `7` | Number of daily copies kept in `backups/` (see “Backup and restore”). |

See `.env.example`. No secret is required: passwords are hashed with scrypt and a random salt.

<a id="option-a--hostinger-web-ou-cloud-application-nodejs"></a>

## Option A — Hostinger Web or Cloud (Node.js application)

Hostinger builds the game itself from the GitHub repository's `main` branch (linked once in hPanel:
*Websites → Manage → Advanced → Git*).

| Setting | Value | Why |
| --- | --- | --- |
| Application type | **Other** | If detected as “Vite”, the project would become a static site: no accounts and no online play |
| Node.js version | 22 | 20 is the minimum |
| Package manager | npm | The `.npmrc` file retains build tools |
| Build script | `build` | Produces `dist/` |
| Entry file | **`app.cjs`** | The Hostinger launcher loads the application with `require()`; this file starts `server/index.js` |
| Output directory | empty | The entry point is in the root directory |
| `DATA_DIR` variable | a directory **outside the site**, e.g. `/home/<compte>/lableague-data` | Every update replaces the site directory: accounts stored inside it would be erased |

Things to know about these plans:

- **Sleep**: after 5 minutes with no visitors, the application stops and restarts on the next visit. Accounts
  are written to disk 1.5 s after every change. An open game page is enough to keep the server awake.
- **Update**: every merge into `main` republishes the site. Online matches in progress are interrupted.
  The new version signals its presence (`lableague.json.next`); the old one saves everything, stops and hands
  over (it removes `lableague.json.owner`); then the new one reads the accounts: about one second, 5 at most.
  One instance at a time.
- **Player addresses**: Hostinger reports three identical addresses (`a a a` in the log), namely the player's address.
  The default `TRUST_PROXY=1` is suitable: it is the address written by the last relay and cannot be forged.
- **Verification**: `https://votre-domaine/api/health` responds with `{"ok":true,…}`.

<a id="option-b--vps-hostinger-ubuntu-avec-pm2-et-nginx"></a>

## Option B — Hostinger VPS (Ubuntu) with PM2 and Nginx

```bash
# 1. Node.js 22 and tools
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs nginx
sudo npm install -g pm2

# 2. Code
sudo mkdir -p /opt/lableague /var/lib/lableague && sudo chown $USER /opt/lableague /var/lib/lableague
git clone <votre-dépôt> /opt/lableague && cd /opt/lableague
npm ci && npm test && npm run build

# 3. Service
DATA_DIR=/var/lib/lableague PORT=8787 pm2 start server/index.js --name lableague
pm2 save && pm2 startup
```

Nginx configuration (`/etc/nginx/sites-available/lableague`) — the `Upgrade` block is essential for WebSocket:

```nginx
server {
  server_name votre-domaine.fr;
  location / {
    proxy_pass http://127.0.0.1:8787;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 120s;
  }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/lableague /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt-get install -y certbot python3-certbot-nginx && sudo certbot --nginx -d votre-domaine.fr
```

<a id="mise-à-jour"></a>

## Updates

```bash
cd /opt/lableague && git pull && npm ci && npm test && npm run build && pm2 restart lableague
```

The server shuts down cleanly on `SIGTERM`/`SIGINT` (pending data is written to disk).

<a id="sauvegarde-et-restauration"></a>

## Backup and restore

The server copies `lableague.json` **once a day** to `backups/` (next to the data file, so in
`DATA_DIR/backups/`), on start-up and then every 24 h. Each copy carries the date:
`lableague-AAAA-MM-JJ.json`. Only one copy per day; the latest `BACKUP_KEEP` (7 by default) are
kept, older ones are deleted. `GET /api/health` returns the date of the latest copy
(`backup` field). Copies contain nothing more than the data file (nickname + hashed password,
progress, leaderboard) — remember to restrict access to the directory.

<a id="restaurer-une-copie-pas-à-pas"></a>

### Restore a copy (step by step)

Example with `DATA_DIR=/var/lib/lableague` and PM2; adjust the path and stop command.

1. **Stop the service**: `pm2 stop lableague`.
2. **Check the copy to restore** (the latest one, or the one before the incident):
   ```bash
   ls -t /var/lib/lableague/backups/
   node -e "JSON.parse(require('fs').readFileSync('/var/lib/lableague/backups/lableague-AAAA-MM-JJ.json','utf8'));console.log('copie lisible')"
   ```
3. **Keep the current file just in case**: `mv /var/lib/lableague/lableague.json /var/lib/lableague/lableague.cassé.json`
   (the server refuses to start with an unreadable file in any case, without ever overwriting it).
4. **Restore the copy**: `cp /var/lib/lableague/backups/lableague-AAAA-MM-JJ.json /var/lib/lableague/lableague.json`.
5. **Restart**: `pm2 start lableague` (or `pm2 restart lableague`), then check
   `GET /api/health` → `{"ok":true,…}` and sign in to a known account again.
6. Data created after the copy (accounts created, matches played since) is lost: let the players know.

> 💡 For additional protection, copy `backups/` off the server (rsync, object storage...):
> local copies do not protect against disk loss.

<a id="vérifications-après-mise-en-ligne-recette"></a>

## Post-deployment checks (acceptance testing)

1. `GET /api/health` → `{"ok":true}`.
2. Home page in **French** by default, **EN** switch remembered.
3. Create an account (nickname + password), sign out, sign in again.
4. Two different browsers: private Manager room using a code → draft → match → report with XP/ELO.
5. Arena: quick match in two browsers → both players move, bots fill empty slots.
6. Delete a test account from the profile.

<a id="capacité"></a>

## Capacity

A Manager room consumes very little (10 to 40 simulation steps per second); an Arena room simulates 10 players
at 30 Hz and broadcasts ~20 snapshots/s (≈ 15 KB/s per player). A small VPS (1 vCPU, 1 GB) can comfortably host
several dozen simultaneous rooms. Built-in limits: 500 rooms, 8 real-time connections per IP, messages of up to
8 KB, ~60 messages/s per connection, 10 sign-in/registration attempts per minute per IP, 10 failed sign-in
attempts per nickname every 15 minutes, 6-character room codes generated with cryptographic randomness.

<a id="option-c--vps-avec-docker"></a>

## Option C — VPS with Docker

```bash
docker build -t lableague .
docker run -d --name lableague --restart unless-stopped -p 8787:8787 -v lableague-data:/data lableague
```

Put Nginx (Option B configuration) in front of the container for HTTPS and WebSocket. Data persists in
the `lableague-data` volume (which should be backed up).
