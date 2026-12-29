# ⚽🧬 Pro Scientific Soccer (anciennement « Lab League »)

Jeu de football **5 contre 5 de scientifiques**, jouable **en ligne dans le navigateur**, « 2 en 1 » :

- **🧪 Le Labo Tactique (Manager 1v1)** — draft en serpentin des 16 scientifiques, composition, formation,
  stratégie, puis match en direct (vue tactique 2D ou **vue Stade 3D**) : power-ups, remplacements, matrice tactique,
  synergies de domaine, rapport complet. Contre un autre manager en ligne ou un manager virtuel (3 niveaux).
- **🏟️ L'Arène (Action 5v5 à la 3ᵉ personne)** — incarne un scientifique dans une arène vitrée en 3D (Three.js) :
  sprint, tir chargé, passes, lobs, tacles glissés, plongeons du gardien, power-up de domaine. Jusqu'à 10 humains,
  **bots de complément**, entrée/sortie en cours de match.

Points forts : matrice tactique pierre-feuille-ciseaux entre les 6 stratégies scientifiques, synergies de domaine,
causerie de mi-temps, courbe xG, vue Stade 3D du match Manager ; dans l'Arène, ralenti automatique des buts,
appel de balle (tes coéquipiers bots te servent), crochet, mini-carte, entraînement guidé ; commentaire vocal
des buts, grades académiques, ELO, 18 « publications » (succès), récompenses cosmétiques de club.

**Nouveautés (vague premium)** :

- **64 power-ups** (4 par scientifique, liés à son domaine : celui du prototype + 3 nouveaux, 7 nouveaux effets d'Arène) ;
  **2 emportés par match**, choisis avant le coup d'envoi (Manager et Arène).
- **Vestiaire** : apparence détaillée façon RPG de chaque scientifique (morphologie, 22 coiffures dont 4 mulets, pilosité,
  lunettes, couvre-chefs, 8 styles de tenue, accessoires, couleurs libres), enregistrée sur le compte et **visible de tous en ligne**.
- **Caméras du match Manager en 3D** : réalisateur automatique, latérale, tribune, frontale, ballon, joueur suivi, caméra libre, plein écran.
- **Contrôles** : flèches (main droite) + actions sous la main gauche, disposition AZERTY / QWERTY / QWERTZ (détection
  automatique), réaffectation clavier et manette, souris optionnelle, manette USB (vibrations).
- **Changement de joueur** en cours de match vers un coéquipier piloté par un bot (manuel ou automatique).
- **Rendu premium** : post-traitements (bloom, anticrénelage, occlusion ambiante, étalonnage), qualité adaptative,
  avatars cel-shading animés (machine à états, transitions, célébrations), stade vivant ; compteur F3 et banc d'essai `#/bench`.

**Vague 6 (gameplay et personnalisation)** :

- **Caractéristiques libres** : même budget de 612 points pour chaque scientifique (25 à 95 par caractéristique),
  réparti par le joueur dans le Vestiaire (préréglages par poste) ; profil par défaut = forme d'origine ramenée au budget ;
  **archétype + poste idéal** à la place de la note « overall » ; **biographies adaptatives** (FR/EN, selon forces,
  faiblesses et domaine scientifique ; bio d'origine pour le profil d'origine).
- **Gestes techniques** (Geste + direction) : crochet, feinte de corps, roulette, passement de jambes, petit pont,
  une-deux avec la paroi, appui mural — réussite selon le Dribble.
- **Défense** : un seul tacle, sans étourdissement ; pressing maintenu ; fautes selon les caractéristiques défensives,
  **coups francs et penaltys**, aucun carton (Arène et Manager). Chaque caractéristique a un effet mesurable (tests).
- **Visages** : formes de visage, d'yeux, sourcils, nez ; têtes adultes ; coiffures réalistes (mulets dans la liste).

**Vague 7 (plaisir de jeu, carrière, téléphone)** :

- **Corps humains** : avatars sculptés sur une base anatomique libre (MakeHuman, CC0), 4 morphologies, muscles, doigts,
  visages modelés, tenues découpées sur le corps ; portraits 3D des 16 scientifiques dans toute l'interface.
- **Frappe en zone verte** : la jauge a une zone verte, relâcher dedans donne une frappe parfaite ; frappe enroulée,
  annulable (feinte de frappe) ; **têtes, volées et retournés** sur ballon aérien.
- **13 gestes techniques** : aux 7 premiers s'ajoutent élastique, râteau, sombrero, arc-en-ciel, grand pont et feinte
  de frappe ; ils s'enchaînent (combo) et remplissent la jauge **Eurêka**.
- **16 frappes signatures** (une par scientifique : Double hélice, Réaction en chaîne, Boucle infinie…) quand la jauge
  Eurêka est pleine : mise en scène, trajectoire et effets propres, geste à réussir au bon moment ; toujours arrêtables.
- **Carrière** : maîtrise de chaque scientifique (10 niveaux), talents et crampons sous forme de **compromis** (jamais plus
  fort, seulement différent), célébrations à débloquer, **3 missions par jour**, 5 **ateliers** d'entraînement avec médailles.
- **Progression sauvegardée** sur le compte (pseudo + mot de passe), y compris en solo ; un invité garde la sienne dans son
  navigateur, et elle est reprise s'il crée un compte.
- **PC, manette et téléphone** (portrait et paysage) : boutons tactiles selon la situation, balayage = geste technique,
  menus entièrement navigables à la manette, jeu installable sur l'écran d'accueil.
- **Temps forts** : en fin de match d'Arène, revoir chaque but (8 au plus) au ralenti, avec buteur, geste et passeur.
- **Tenue du club** : aperçu 3D sur la page Club (face, dos, écusson) ; en Arène privée ou solo, l'équipe de l'hôte porte
  vraiment le nom, les couleurs et l'écusson de son club.
- **Jeu sans réseau** : après une première visite, le solo (Arène, Manager, ateliers) s'ouvre sans connexion ; la
  progression est envoyée au compte dès le retour du réseau ; un bandeau propose les nouvelles versions.

### Commandes par défaut (schéma « flèches + main gauche »)

| Action | Clavier (position physique, libellé AZERTY / QWERTY) | Manette |
| --- | --- | --- |
| Se déplacer | Flèches | Stick gauche |
| Sprint (maintenir) | Espace (pouce) / Maj | RT |
| Tir (maintenir = charger, relâcher dans la zone verte) · ballon en l'air : tête, volée ou retourné · adversaire au ballon : tacle | D | B |
| Passe · adversaire au ballon (maintenir) : pressing | S | A |
| Lob | Q / A | X |
| Geste technique (+ direction ; pendant une frappe chargée : feinte de frappe) | F | Y, ou stick droit d'un coup sec |
| Tacle (touche dédiée) · Pressing (maintenir) | X · W / Z | → · ← |
| Changer de joueur | A / Q | LB |
| Appel de balle | Z / W | ↑ |
| Frappe signature (jauge Eurêka pleine), puis Tir au bon moment | G | R3 |
| Power-up 1 / 2 | E / R | RB / LT |
| Caméra · Tableau · Menu | C · Tab · Échap | View · ↓ · Menu |

**Sur téléphone** : pouce gauche n'importe où à gauche = joystick (pousser à fond = sprint) ; à droite, les boutons changent
selon la situation (Tir / Passe avec le ballon, Tacle / Pressing sans) ; balayer l'écran à droite = geste technique dans
cette direction ; bouton 💡 quand la jauge Eurêka est pleine.

Schéma « clavier + souris » (ZQSD / WASD, souris pour la caméra) disponible dans les réglages ; toutes les commandes sont réaffectables.

**Menu (Échap)** : en solo contre les bots, le match est réellement suspendu (chrono, bots, recharges) jusqu'à « Reprendre » ;
en ligne avec d'autres humains, il continue et le menu le signale. **Manager contre un bot** : composition sans limite de
temps (départ sur « Prêt, coup d'envoi ! ») ; en ligne, 60 s. Réglage **Effets réduits** (Réglages et menu de l'Arène) :
ni secousses, ni flashs plein écran, ni lignes de vitesse (activé d'office si le système demande de réduire les animations).

Les **16 personnages**, leurs caractéristiques, postes, slogans, biographies et power-ups sont repris à l'identique
du prototype (`archive/prototype-react/app.jsx`) — vérifié par test automatique — et enrichis (Réflexes de gardien,
apparence 3D, effets Arène, synergies). Interface **français / anglais** (français par défaut). Comptes **sans donnée
personnelle** : pseudo + mot de passe.

Vision produit : [`Vision/Vision.md`](Vision/Vision.md) · Suivi de projet (Méthode V6) : [`.method/index.html`](.method/index.html)

## Démarrage rapide

```bash
npm install
npm run dev        # serveur (8787) + client Vite (5173) → http://localhost:5173
```

Production locale :

```bash
npm run build
npm start          # http://localhost:8787 (site + API + WebSocket)
```

## Vérifier

Tests automatisés (données, i18n, moteurs, IA, comptes, progression, API, serveur temps réel) :

```bash
npm test
npm run build
```

Tests de bout en bout dans un vrai navigateur (Chrome ou Edge sans interface, protocole DevTools).
Ils visent un **serveur de test dédié** — jamais le serveur de recette ni le `data/` réel —
lancé après `npm run build` avec son propre port et son propre fichier de données :

```bash
# terminal 1 : serveur de test (exemple sous Git Bash ; adapter DATA_FILE sous PowerShell)
PORT=8791 DATA_FILE=$TMP/ll-smoke-data.json node server/index.js

# terminal 2 : les trois parcours (captures dans smoke-out/ et smoke-uat2/)
SMOKE_URL=http://localhost:8791 npm run smoke         # parcours mono-joueur
SMOKE_URL=http://localhost:8791 npm run smoke:online  # deux joueurs en ligne
SMOKE_URL=http://localhost:8791 npm run smoke:uat2    # retest des correctifs UAT-002
```

`npm run smoke`, `npm run smoke:online` et `npm run smoke:uat2` visent par défaut le serveur de test
`http://localhost:8791` (jamais le port 8787 de `npm start`, souvent celui de la recette) ou l'adresse de **`SMOKE_URL`** ; pour un autre dossier de captures ou une
sous-suite d'étapes, lancer le script `.mjs` directement avec ses arguments `[url] [dossier] [étapes]`.

Machine lente (rendu logiciel, peu d'images par seconde) : la variable **`SMOKE_SLOW`** multiplie
**toutes** les attentes des trois scripts (chargement de page : jusqu'à 60 s × facteur) —
même verdict, plus de patience.

```bash
SMOKE_SLOW=2 node scripts/smoke-uat2.mjs http://localhost:8791 smoke-uat2
```

Le workflow GitHub **Smoke** (onglet *Actions*, déclenchement manuel `workflow_dispatch`) exécute
le build, un serveur de test sur port dédié, le parcours mono-joueur et le retest UAT-002
(hors TD-004, dont la validation reste visuelle dans Edge), puis publie les captures en artefact.
GitHub ne propose le bouton *Run workflow* que pour les workflows présents sur la branche par défaut (`main`) :
il apparaît après la fusion de la branche qui l'introduit ; on choisit alors la branche à tester.

## Architecture

```
shared/             code isomorphe (serveur ET navigateur)
  data/             personnages, power-ups (64), caractéristiques (budget), textes de profil (bios adaptatives,
                    archétypes), apparences, narration FR/EN, enrichissements, formations, stratégies
  club.js           identité du club : contrôle des valeurs, couleurs portées en match
  profile.js        apparences et sélections de power-ups d'un joueur (nettoyées)
  manager/          moteur de match Manager v3 (déterministe) + manager virtuel
  action/           simulation physique de l'Arène (30 Hz) + bots
  rooms/            salles Manager / Arène (draft, composition, match, entrée en cours de partie)
  lobby.js          salles, codes, partie rapide
  progression.js    XP, grades académiques, ELO, publications (succès)
  career.js         carrière : maîtrise par scientifique, missions du jour, ateliers, reprise de la progression d'invité
server/             Node.js : HTTP statique + API REST + WebSocket (ws), comptes (scrypt), persistance JSON
app.cjs             point d'entrée pour les hébergeurs qui chargent l'application eux-mêmes (Hostinger)
src/                client React 19 + Vite
  pages/            accueil, scientifiques, power-ups, club, compte, profil, classement, aide, réglages, Manager, Arène
  render2d/         vue tactique canvas
  three/            vue 3D : stade, avatars procéduraux animés, ballon, effets, caméras (cameraRig), contrôles
                    (controls + input), pipeline de rendu et qualité adaptative (render/), adaptateur Manager → 3D
  pwa/ · net/       jeu sans réseau (service worker, boîte d'envoi), API et temps réel
  audio/            sons synthétisés (WebAudio)
  i18n/             catalogues FR / EN
scripts/            outils hors ligne : corps des avatars (avatar/), portraits et icônes (portraits/), parcours navigateur
tests/              node:test
deploy/             guide Hostinger
archive/            ancien code Rust (desktop/mobile) et prototype React, conservés pour référence
```

Le **solo contre les bots** exécute le même code de salle directement dans le navigateur : il fonctionne même sans
serveur. En ligne, le serveur fait autorité (anti-triche) ; le client interpole les instantanés et prédit le
déplacement du joueur local.

### Où est gardée la progression ?

Le navigateur envoie le résultat d'un match ou d'un atelier au serveur ; le serveur le vérifie, le borne, calcule lui-même
l'expérience et l'écrit dans son fichier de données (`data/`, sauvegardé chaque jour dans `data/backups/`). Un match **en
ligne** est arbitré par le serveur : ses résultats sont sûrs. Un match **solo** se joue dans le navigateur : il rapporte une
part réduite, plafonnée par jour, et ne compte jamais pour le classement.

### Comment le jeu fonctionne sans réseau

À la première visite, le navigateur installe un petit programme, `sw.js` (« service worker »), qui garde une copie des
fichiers du jeu. Sans réseau, il les fournit à la place du serveur. La liste des fichiers est écrite à chaque
`npm run build` par `scripts/pwa-plugin.mjs`, avec un numéro de version : si elle change, l'ancienne copie est effacée.
Rien de ce qui passe par `/api` ou `/ws` n'est gardé. Les résultats obtenus hors ligne attendent dans une « boîte
d'envoi » du navigateur (`src/net/outbox.js`), une par compte, puis partent au retour du réseau.
En développement (`npm run dev`), ce mécanisme est désactivé.

| Route | Rôle |
| --- | --- |
| `POST /api/auth/register` · `/login` · `/logout` | créer un compte, se connecter, se déconnecter |
| `GET` / `PATCH` / `DELETE /api/me` | lire son profil, enregistrer préparation et réglages, supprimer son compte |
| `POST /api/me/solo` · `/drill` | enregistrer un match solo, un score d'atelier |
| `POST /api/me/import` | reprendre la progression d'invité, une seule fois |

### Refaire les portraits ou les corps (facultatif)

`scripts/portraits/render.mjs` photographie les avatars 3D (Playwright requis) ; `icons.mjs` fabrique les icônes de
l'application ; `scripts/avatar/build_anatomy.py` reconstruit le corps à partir des fichiers MakeHuman. Le jeu n'exécute
jamais ces scripts : leurs résultats sont déjà dans le dépôt.

## Crédits

Voir [`NOTICE.md`](NOTICE.md) : corps MakeHuman / MPFB2 (CC0), polices Barlow Condensed, Inter et Orbitron (licence OFL).

## Déploiement

Voir [`deploy/HOSTINGER.md`](deploy/HOSTINGER.md) (Hostinger Cloud Node.js ou VPS + PM2 + Nginx).
