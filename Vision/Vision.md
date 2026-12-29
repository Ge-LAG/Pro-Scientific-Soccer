# Product vision — Lab League · Scientific Football Manager 5v5

> Vision document written from the Product Owner's perspective, without technical jargon.
> It builds on the existing prototype (`app.jsx`) and sets the direction for the online game.

---

<a id="1-en-une-phrase"></a>

## 1. In one sentence

**Lab League is a 5-a-side football game playable in your browser, where scientists turn their field of expertise into
superpowers on the pitch — and where you can choose to manage your team like a coach or play as a player yourself.**

<a id="2-ce-que-le-prototype-nous-apprend"></a>

## 2. What the prototype teaches us

The `app.jsx` prototype laid the foundation for the game's identity. We keep everything that gives it its character:

- **16 scientific consultants** (Roland, Loïc, David, Thibault, Henry, Romain, Théo, Franck,
  Aurélien, Lucien, Joffrey, Yacine, Djilani, Médéric, Guillaume, Patrice), each with their field
  (IT, Chemistry, Cybersecurity, Food Science, Business...), position, slogan, humorous biography
  and **8 attributes** (Finishing, Tackling, Dribbling, Stamina, Strength, Speed, Vision,
  Composure).
- **One power-up per scientist**, drawn directly from their profession: “Production Hotfix”,
  “DNA Editing”, “Total Firewall”, “Board Call”... They boost certain abilities and weaken others: every power
  comes at a cost.
- **Team strategies with scientific names**: Thermodynamic Equilibrium, Osmotic Pressure,
  Chain Reaction, DNA Replication, Nuclear Fission, Faraday Effect.
- **A commentator who speaks the language of each field**: an IT specialist's goal is a “commit accepted”,
  a chemist's an “exothermic reaction”.
- **A neon futuristic lab atmosphere**: dark background, cyan / magenta / lime green colours,
  frosted-glass cards.

What the prototype did not yet allow: actual **online** play (it only worked between two tabs on the same
computer), **taking control of a player**, keeping track of progress, or playing alone when few human opponents
are available.

<a id="3-la-promesse--un-jeu--2-en-1-"></a>

## 3. The promise: two games in one

<a id="mode-1--le-labo-tactique-manager-1-contre-1"></a>

### Mode 1 — The Tactical Lab (1v1 Manager)

*For strategists.* I create my club (name, colours, crest), recruit my 5 starting players and
substitutes from the 16 scientists, choose my formation and strategy. During the match, which I watch
unfold live, I react: I change strategy, trigger power-ups at the right moment and bring on a fresh substitute
when a player gets tired.

- **Online against another manager**: each chooses their players in a *draft* (taking turns, each scientist
  can belong to only one team), then the match is played live.
- **Against a virtual manager** if no one is available, with three levels: *Intern*, *Researcher*, *Nobel Prize*.
- **A full post-match report**: score, statistics, player ratings, player of the match,
  coaching tips and highlights.
- **Watch my match in 3D like on TV**: I switch from the tactical view to the 3D stadium and
  choose my camera — automatic director, side, stand, behind the goal, on the ball,
  on a particular player, or a free camera I control myself.

<a id="mode-2--larène-action-5-contre-5-à-la-troisième-personne"></a>

### Mode 2 — The Arena (5v5 third-person action)

*For players.* I play as **one** scientist and control them myself, with an over-the-shoulder camera,
in a futuristic arena enclosed by glass walls (the ball bounces off them, so play never stops).
I run, sprint, pass, shoot, tackle — and activate my character's power-up at the decisive moment.

- **Up to 10 humans** in a single match; **empty slots are filled by virtual players**
  who make way as soon as a human joins.
- Attributes really matter: Médéric is a rocket, Franck shoots like a cannon but runs slowly,
  Djilani is a wall and Patrice sees the whole pitch.
- Short matches (2 × 3 minutes by default) for playing one match after another with friends.
- **Natural keyboard controls**: I move with the arrow keys (right hand) and all the actions are under my left hand
  (pass, shoot, lob, cut, switch player, power-ups, sprint with the thumb). AZERTY or QWERTY: I choose in settings
  and can remap every key. A mouse and **USB controller** are also options.
- **Skill moves** (roulette, body feint, cut, nutmeg, one-two off the wall, wall push-off) whose success depends on
  dribbling; **in defence**, a tackle (without stun) and safer but less effective pressing; fouls lead to
  **free kicks and penalties**, without cards (in both modes).
- **Shoot at the right time**: the shot gauge has a green zone; releasing within it produces a perfect shot.
  Ball in the air: header, volley or bicycle kick.
- **One signature shot per scientist**: chaining skill moves, passes and ball recoveries fills the **Eureka** gauge;
  when full, it triggers a spectacular shot based on the character's profession. The goalkeeper can always save it.
- **On a computer (keyboard, mouse, gamepad) or a phone**, in portrait or landscape.
- **Switch players during the match** when my team isn't full of humans: I take control of the best-positioned
  team-mate (never another human's player), on demand or automatically when I pass.

<a id="dans-les-deux-modes"></a>

### In both modes

- **4 power-ups per scientist**, all linked to their field (the prototype one + 3 new ones):
  before each match I choose **the 2** each scientist takes along. That makes for varied game plans.
- **My scientists, my style**: in the *Locker room*, I customize their appearance as in a role-playing game —
  build, hairstyle (including four mullets: modern, shaved sides, 80s perm, classic), beard, glasses, headwear,
  outfit (footballer, scientist, rock star, medieval, Renaissance, futuristic, quirky, funny) and accessories.
  **Everyone sees my style online**, and team colours always remain clear.
- **Premium game rendering**: polished neon cartoon style, lighting and effects, smooth animations
  (running, shooting, slide tackles, dives, celebrations), quality that adapts to the computer.
- **My scientists, my settings**: I freely allocate each one's attribute points (the same budget for everyone);
  their biography, **archetype** (Goalscorer, Playmaker, Wall...) and **ideal position** adapt automatically.
  Every attribute has a real effect on play (speed, shots, passes, tackles, skill moves, saves...).
- **Play straight away, even alone**: virtual players always fill empty slots.
- **Private rooms with a shareable code** to play with friends, or **quick match** to be placed automatically.
- **French and English**, with French as the default.

<a id="4-pour-qui-"></a>

## 4. Who is it for?

| Profile | What they're looking for | What Lab League offers them |
| --- | --- | --- |
| The scientific colleague | Recognize themselves, laugh at nods to their profession | Characters and commentary drawn from their field |
| The management-game fan | Think, optimize, beat a rival | Manager mode, draft, strategies, synergies |
| The gamepad player | Fast action with friends | Third-person 5v5 online Arena mode |
| The casual player | Play for 5 minutes without commitments | Quick matches, bots, no installation |

<a id="5-compte-joueur--simple-et-respectueux"></a>

## 5. Player account: simple and respectful

- Create an account with **a nickname and a password. Nothing else**: no email address,
  real name or date of birth. No personal data.
- You can **play as a guest** against bots without an account; an account lets you play online and keep your progress.
- Players can **delete their account** at any time.

<a id="6-progression-et-rejouabilité"></a>

## 6. Progression and replayability

- **Academic grade** that rises with experience: Intern → PhD Student → Postdoc →
  Lecturer → Professor → Research Director → Nobel Prize.
- **Mastery of each scientist**: the more I play them, the more perks, boots and celebrations I unlock.
  Each choice has an advantage **and** a disadvantage: progression brings styles, never power.
- **Daily missions** and training **drills** with medals, in solo play and online alike.
- **Leaderboard** for managers (points gained or lost against other humans) and Arena players (wins, goals, assists).
- **Publications** (unlockable achievements): “First published paper” (first goal), “Peer review” (10 wins),
  “Impact factor” (hat-trick)...
- **Lab Championship**: a solo season of 5 rounds against increasingly strong virtual clubs,
  with a league table and a title to win.
- **Club rewards**: additional crests and colours unlocked by rising through the grades.
- **Lab synergies**: combining scientists from closely related fields (two IT specialists, two banking specialists,
  the chemistry family...) gives small team bonuses — another reason to experiment with line-ups.

<a id="7-ce-qui-ne-change-pas-engagement-po"></a>

## 7. What stays the same (PO commitment)

1. The 16 characters, their names, positions, slogans, biographies and fields.
2. Their original attributes serve as the **starting profile**: since Wave 6, **the player allocates each scientist's
   points** (the same budget for everyone; no scientist is “better” than another); only their power-ups set them apart.
   The biography adapts to the chosen allocation (the original is retained for the original profile).
3. The principle: **scientist footballers using power-ups linked to their field of study**.
4. The humour and neon lab universe.

<a id="8-critères-de-réussite"></a>

## 8. Success criteria

- A newcomer starts a match against bots **in under a minute** after arriving on the site, without an account.
- Two friends on two different computers play together **through a simple room code**.
- An Arena match stays **smooth** on an ordinary laptop.
- Each scientist **feels different** with a gamepad in hand.
- The game works **in the browser**, without installation, and can be hosted on a service such as Hostinger Cloud.

<a id="9-hors-périmètre-pour-cette-version"></a>

## 9. Out of scope for this version

- Native mobile application (the game remains playable in a recent browser).
- Purchases, currency, advertising.
- Scheduled tournaments, seasonal leagues, voice chat (possible future additions).

<a id="10-pistes-pour-la-suite"></a>

## 10. Future directions

- Seasonal tournaments and championships between clubs.
- New scientists and new fields (astrophysics, neuroscience...).
- Spectator mode with live commentary.
- In the longer term, a **shared platform** hosting several games, including SliceX Tennis and Lab League, with a single
  account (direction set by Guillaume on 29/12/2026; not yet launched).
