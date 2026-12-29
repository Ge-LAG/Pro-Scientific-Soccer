# ⚽🧬 Pro Scientific Soccer (formerly “Lab League”)

A **5-a-side football game featuring scientists**, playable **online in your browser**, with two games in one:

- **🧪 The Tactical Lab (1v1 Manager)** — snake draft of the 16 scientists, line-up, formation,
  strategy, then a live match (2D tactical view or **3D Stadium view**): power-ups, substitutions, tactical matrix,
  field synergies, comprehensive match report. Play another manager online or a virtual manager (3 difficulty levels).
- **🏟️ The Arena (5v5 third-person action)** — play as a scientist in a 3D glass-walled arena (Three.js):
  sprint, charged shots, passes, lobs, slide tackles, goalkeeper dives, field-based power-up. Up to 10 humans,
  **bots to fill empty slots**, and drop-in/drop-out during matches.

Highlights: rock-paper-scissors tactical matrix between the 6 scientific strategies, field synergies,
half-time team talk, xG graph and 3D Stadium view for Manager matches; in the Arena, automatic slow-motion goal replays,
call for the ball (your bot team-mates pass to you), cuts, mini-map and guided training; spoken goal commentary,
academic grades, ELO, 18 “publications” (achievements) and cosmetic club rewards.

**New features (premium wave)**:

- **64 power-ups** (4 per scientist, linked to their field: the prototype power-up + 3 new ones, with 7 new Arena effects);
  **2 taken into each match**, selected before kick-off (Manager and Arena).
- **Locker room**: detailed RPG-style appearance customization for each scientist (body build, 22 hairstyles including 4 mullets,
  facial hair, glasses, headwear, 8 outfit styles, accessories and freely selectable colours), saved to the account and
  **visible to everyone online**.
- **3D Manager match cameras**: automatic director, side, stand, front, ball, following a player, free camera, full screen.
- **Controls**: arrow keys (right hand) + actions under the left hand, AZERTY / QWERTY / QWERTZ layouts (automatic detection),
  remappable keyboard and gamepad controls, optional mouse, USB controller (vibration).
- **Switch players** during a match to a bot-controlled team-mate (manually or automatically).
- **Premium rendering**: post-processing (bloom, anti-aliasing, ambient occlusion, colour grading), adaptive quality,
  animated cel-shaded avatars (state machine, transitions, celebrations), lively stadium; F3 counter and `#/bench` benchmark.

**Wave 6 (gameplay and customization)**:

- **Freely configurable attributes**: an equal budget of 612 points for each scientist (25 to 95 per attribute),
  allocated by the player in the Locker room (position presets); default profile = original shape scaled to the budget;
  **archetype + ideal position** instead of an overall rating; **adaptive biographies** (FR/EN, based on strengths,
  weaknesses and scientific field; original bio for the original profile).
- **Skill moves** (Skill + direction): cut, body feint, roulette, stepover, nutmeg,
  one-two off the wall, wall push-off — success depends on Dribbling.
- **Defending**: a single tackle without stun; hold to press; fouls based on defensive attributes,
  **free kicks and penalties**, no cards (Arena and Manager). Each attribute has a measurable effect (tests).
- **Faces**: face shapes, eye shapes, eyebrows, noses; adult heads; realistic hairstyles (mullets included).

**Wave 7 (fun, career, phone)**:

- **Human bodies**: avatars sculpted from an openly available anatomical base (MakeHuman, CC0), 4 body builds, muscles, fingers,
  modelled faces, outfits cut to fit the body; 3D portraits of all 16 scientists throughout the interface.
- **Green-zone shots**: the gauge has a green zone; releasing within it produces a perfect shot; curled shots,
  which can be cancelled (fake shot); **headers, volleys and bicycle kicks** for aerial balls.
- **13 skill moves**: elastico, drag-back, sombrero, rainbow flick, knock-and-run and fake shot join the first 7;
  chain them (combo) to fill the **Eureka** gauge.
- **16 signature shots** (one per scientist: Double Helix, Chain Reaction, Infinite Loop...) when the
  Eureka gauge is full: distinctive presentation, trajectory and effects, a timed move to execute correctly;
  the shots can always be saved.
- **Career**: mastery of each scientist (10 levels), perks and boots as **trade-offs** (never stronger,
  just different), unlockable celebrations, **3 daily missions**, 5 training **drills** with medals.
- **Saved progress** on the account (nickname + password), including solo play; guests keep their progress in the
  browser, and it is carried over if they create an account.
- **PC, gamepad and phone** (portrait and landscape): context-sensitive touch buttons, swipe = skill move,
  fully gamepad-navigable menus, game installable on the home screen.
- **Highlights**: at the end of an Arena match, watch each goal (up to 8) in slow motion, with scorer, move and assister.
- **Club kit**: 3D preview on the Club page (front, back, crest); in a private or solo Arena match, the host's team
  actually wears their club's name, colours and crest.
- **Offline play**: after a first visit, solo modes (Arena, Manager, drills) open without a connection;
  progress is sent to the account when the network returns; a banner offers new versions.

<a id="commandes-par-défaut-schéma--flèches--main-gauche-"></a>

### Default controls (“arrows + left hand” layout)

| Action | Keyboard (physical position, AZERTY / QWERTY key label) | Gamepad |
| --- | --- | --- |
| Move | Arrow keys | Left stick |
| Sprint (hold) | Space (thumb) / Shift | RT |
| Shoot (hold = charge, release in the green zone) · ball in the air: header, volley or bicycle kick · opponent has the ball: tackle | D | B |
| Pass · opponent has the ball (hold): press | S | A |
| Lob | Q / A | X |
| Skill move (+ direction; during a charged shot: fake shot) | F | Y, or flick the right stick |
| Tackle (dedicated key) · Press (hold) | X · W / Z | → · ← |
| Switch players | A / Q | LB |
| Call for the ball | Z / W | ↑ |
| Signature shot (full Eureka gauge), then Shoot at the right moment | G | R3 |
| Power-up 1 / 2 | E / R | RB / LT |
| Camera · Scoreboard · Menu | C · Tab · Esc | View · ↓ · Menu |

**On a phone**: left thumb anywhere on the left = joystick (push all the way = sprint); on the right, buttons change
with the situation (Shoot / Pass with the ball, Tackle / Press without it); swipe on the right side of the screen =
skill move in that direction; 💡 button when the Eureka gauge is full.

A “keyboard + mouse” layout (ZQSD / WASD, mouse for camera) is available in settings; all controls are remappable.

**Menu (Esc)**: in solo play against bots, the match really pauses (clock, bots, cooldowns) until “Resume”;
online with other humans, it continues and the menu tells you so. **Manager against a bot**: no time limit for the
line-up (starts on “Ready, kick-off!”); online, 60 s. **Reduced effects** setting (Settings and Arena menu):
no screen shake, full-screen flashes or speed lines (enabled automatically if the system requests reduced motion).

The **16 characters**, their attributes, positions, slogans, biographies and power-ups are carried over unchanged
from the prototype (`archive/prototype-react/app.jsx`) — verified by automated tests — and expanded (goalkeeper Reflexes,
3D appearance, Arena effects, synergies). **French / English** interface (French by default).
Accounts **without personal data**: nickname + password.

Product vision: [`Vision/Vision.md`](Vision/Vision.md) · Project tracking (Method V6): [`.method/index.html`](.method/index.html)

<a id="démarrage-rapide"></a>

## Quick start

```bash
npm install
npm run dev        # server (8787) + Vite client (5173) → http://localhost:5173
```

Local production:

```bash
npm run build
npm start          # http://localhost:8787 (site + API + WebSocket)
```

<a id="vérifier"></a>

## Verification

Automated tests (data, i18n, engines, AI, accounts, progression, API, real-time server):

```bash
npm test
npm run build
```

End-to-end tests in a real browser (headless Chrome or Edge, DevTools protocol).
They target a **dedicated test server** — never the acceptance-test server or the real `data/` —
started after `npm run build` with its own port and data file:

```bash
# terminal 1: test server (Git Bash example; adjust DATA_FILE in PowerShell)
PORT=8791 DATA_FILE=$TMP/ll-smoke-data.json node server/index.js

# terminal 2: the three journeys (screenshots in smoke-out/ and smoke-uat2/)
SMOKE_URL=http://localhost:8791 npm run smoke         # single-player journey
SMOKE_URL=http://localhost:8791 npm run smoke:online  # two online players
SMOKE_URL=http://localhost:8791 npm run smoke:uat2    # retest of UAT-002 fixes
```

`npm run smoke`, `npm run smoke:online` and `npm run smoke:uat2` target the test server
`http://localhost:8791` by default (never the `npm start` port 8787, often used for acceptance testing), or the
address in **`SMOKE_URL`**; for another screenshot directory or a subset of steps, run the `.mjs` script
directly with its arguments `[url] [dossier] [étapes]`.

Slow machine (software rendering, low frame rate): **`SMOKE_SLOW`** multiplies **all** waits in the three scripts
(page load: up to 60 s × factor) — same verdict, more patience.

```bash
SMOKE_SLOW=2 node scripts/smoke-uat2.mjs http://localhost:8791 smoke-uat2
```

The GitHub **Smoke** workflow (*Actions* tab, manual `workflow_dispatch` trigger) runs the build, a dedicated-port
test server, the single-player journey and the UAT-002 retest (except TD-004, which still requires visual validation
in Edge), then publishes the screenshots as an artifact.
GitHub only offers the *Run workflow* button for workflows on the default branch (`main`): it appears after the branch
introducing the workflow is merged; you then choose which branch to test.

## Architecture

```
shared/             isomorphic code (server AND browser)
  data/             characters, power-ups (64), attributes (budget), profile text (adaptive bios,
                    archetypes), appearances, FR/EN narration, enhancements, formations, strategies
  club.js           club identity: value validation, colours worn in matches
  profile.js        player appearance and power-up selections (sanitized)
  manager/          Manager v3 match engine (deterministic) + virtual manager
  action/           Arena physics simulation (30 Hz) + bots
  rooms/            Manager / Arena rooms (draft, line-up, match, drop-in)
  lobby.js          rooms, codes, quick match
  progression.js    XP, academic grades, ELO, publications (achievements)
  career.js         career: scientist mastery, daily missions, drills, guest progress import
server/             Node.js: static HTTP + REST API + WebSocket (ws), accounts (scrypt), JSON persistence
app.cjs             entry point for hosts that load the application themselves (Hostinger)
src/                React 19 + Vite client
  pages/            home, scientists, power-ups, club, account, profile, leaderboard, help, settings, Manager, Arena
  render2d/         canvas tactical view
  three/            3D view: stadium, animated procedural avatars, ball, effects, cameras (cameraRig), controls
                    (controls + input), rendering pipeline and adaptive quality (render/), Manager → 3D adapter
  pwa/ · net/       offline play (service worker, outbox), API and real time
  audio/            synthesized sounds (WebAudio)
  i18n/             FR / EN catalogs
scripts/            offline tools: avatar bodies (avatar/), portraits and icons (portraits/), browser journeys
tests/              node:test
deploy/             Hostinger guide
archive/            old Rust (desktop/mobile) code and React prototype, kept for reference
```

**Solo play against bots** runs the same room code directly in the browser: it works even without a server.
Online, the server is authoritative (anti-cheat); the client interpolates snapshots and predicts local player movement.

<a id="où-est-gardée-la-progression-"></a>

### Where is progress stored?

The browser sends the result of a match or drill to the server; the server validates it, caps it, calculates the XP
itself and writes it to its data file (`data/`, backed up daily to `data/backups/`). An **online** match is adjudicated
by the server: its results are reliable. A **solo** match takes place in the browser: it awards a reduced share, with
a daily cap, and never counts towards the leaderboard.

<a id="comment-le-jeu-fonctionne-sans-réseau"></a>

### How offline play works

On the first visit, the browser installs a small program, `sw.js` (“service worker”), that keeps a copy of the
game files. When offline, it serves them instead of the server. The file list is written on every `npm run build` by
`scripts/pwa-plugin.mjs`, with a version number: when it changes, the old copy is removed.
Nothing that passes through `/api` or `/ws` is cached. Results obtained offline wait in a browser “outbox”
(`src/net/outbox.js`), one per account, and are sent when the network returns.
In development (`npm run dev`), this mechanism is disabled.

| Route | Purpose |
| --- | --- |
| `POST /api/auth/register` · `/login` · `/logout` | create an account, sign in, sign out |
| `GET` / `PATCH` / `DELETE /api/me` | read the profile, save preparation and settings, delete the account |
| `POST /api/me/solo` · `/drill` | record a solo match, a drill score |
| `POST /api/me/import` | import guest progress, once only |

<a id="refaire-les-portraits-ou-les-corps-facultatif"></a>

### Rebuild the portraits or bodies (optional)

`scripts/portraits/render.mjs` photographs the 3D avatars (requires Playwright); `icons.mjs` generates the application
icons; `scripts/avatar/build_anatomy.py` rebuilds the body from the MakeHuman files. The game never runs these
scripts: their output is already in the repository.

<a id="crédits"></a>

## Credits

See [`NOTICE.md`](NOTICE.md): MakeHuman / MPFB2 bodies (CC0), Barlow Condensed, Inter and Orbitron fonts (OFL licence).

<a id="déploiement"></a>

## Deployment

See [`deploy/HOSTINGER.md`](deploy/HOSTINGER.md) (Hostinger Cloud Node.js or VPS + PM2 + Nginx).
