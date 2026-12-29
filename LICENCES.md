# Third-party resource licences

This human-readable register accompanies the machine-readable register `src/audio/assets/CREDITS.json` (file by file:
source page, author, licence, date, SHA-256 hash of the downloaded file, processing applied). A test
(`tests/audio-assets.test.js`) fails if a game sound is not recorded there under a CC0 licence, or if it is missing here.

<a id="audio--cc0-10-uniquement"></a>

## Audio — CC0 1.0 only

Policy: only sounds whose source page states **CC0 / Creative Commons 0** at the time of download
are accepted (Kenney.nl packs, freesound.org “Creative Commons 0” pages, OpenGameArt.org pages where the sole
licence is CC0). Licence: [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) — no
attribution is required; it is retained for traceability (TD-005). Excluded as a matter of principle: Pixabay
(proprietary licence), Sonniss GDC packs (royalty-free but not CC0), BBC Sound Effects (RemArc), and any extract from
a stadium recording where a PA announcement, a club name or a chant with a recognizable melody can be **heard**.

<a id="enregistrements-de-stade-réels--hors-du-jeu-tant-quils-nont-pas-été-écoutés"></a>

### Real stadium recordings: kept out of the game until auditioned

Three CC0 recordings made in a real stadium (Millerntor, FC St. Pauli, Hamburg; freesound pages 829456 and
829453 below) are **not** in this repository or in the game: the licence covers the recording, not music from a
PA system or a recognizable chant that the microphone may have picked up. Their credits remain under “held” in
`CREDITS.json` and their entries in `HELD` in `src/audio/manifest.js`; crowd ambience and the goal roar
are played instead using synthesis (`crowd.js`, `synth.js`). Adding them requires Guillaume to listen and
explicitly approve.

Downloads and licence-page reviews: 2026-10-19 (UTC); OpenGameArt's “Midnight Drive” licence
reviewed again on 2026-10-20. Processing: trimming, crossfaded loop, level normalization, MP3
(parameters in `CREDITS.json`). Each sound retains a procedural fallback (WebAudio, no file):
the game continues to have sound if a file is missing.

### Kenney.nl

| Œuvre | Auteur | Page source (licence lue) | Fichiers du jeu |
|---|---|---|---|
| Pack « Digital Audio » | Kenney (kenney.nl) | https://kenney.nl/assets/digital-audio | `pu/pass_1.mp3`, `pu/move_1.mp3`, `pu/team_1.mp3`, `pu/slow_1.mp3`, `pu/generic_1.mp3` |
| Pack « Impact Sounds » | Kenney (kenney.nl) | https://kenney.nl/assets/impact-sounds | `ball/glass_1.mp3`, `ball/glass_2.mp3`, `ball/glass_3.mp3`, `ball/post_2.mp3`, `keeper/punch_1.mp3`, `keeper/punch_2.mp3`, `body/thud_1.mp3`, `body/thud_2.mp3` |
| Pack « Interface Sounds » | Kenney (kenney.nl) | https://kenney.nl/assets/interface-sounds | `ui/click.mp3`, `ui/hover.mp3`, `ui/confirm.mp3`, `ui/back.mp3`, `ui/toggle.mp3`, `ui/error.mp3` |
| Pack « Music Jingles » | Kenney (kenney.nl) | https://kenney.nl/assets/music-jingles | `music/win.mp3`, `music/lose.mp3`, `music/draw.mp3`, `music/levelup.mp3` |
| Pack « Sci-Fi Sounds » | Kenney (kenney.nl) | https://kenney.nl/assets/sci-fi-sounds | `pu/shot_1.mp3`, `pu/shield_1.mp3`, `pu/shockwave_1.mp3` |

### freesound.org

| Œuvre | Auteur | Page source (licence lue) | Fichiers du jeu |
|---|---|---|---|
| hit - metallic - basketball hoop pipe 01.wav | Anthousai | https://freesound.org/people/Anthousai/sounds/406490/ | `ball/post_1.mp3` |
| Soccer Ball Kick | bittermelonheart | https://freesound.org/people/bittermelonheart/sounds/555042/ | `ball/kick_1.mp3` |
| Crowd yelling huuuuu (60k persons) during a soccer game in Brazil | felix.blume | https://freesound.org/people/felix.blume/sounds/612131/ | `crowd/ooh_2.mp3` |
| CRWDReac-SOCCER_Millerntor Stadium Crowd Reaction Excited 01 | itmightgetloud | https://freesound.org/people/itmightgetloud/sounds/829453/ | `crowd/roar_1.mp3`, `crowd/roar_2.mp3` — **retenu, absent du dépôt** |
| CRWDReac-SOCCER_Millerntor Stadium Crowd Reaction Mood Waves 01 | itmightgetloud | https://freesound.org/people/itmightgetloud/sounds/829456/ | `crowd/bed_1.mp3` — **retenu, absent du dépôt** |
| crowd clap rhythmic.wav | johnnyguitar01 | https://freesound.org/people/johnnyguitar01/sounds/424793/ | `crowd/claps_1.mp3` |
| Catching a baseball glove | Luisa_Sanchez | https://freesound.org/people/Luisa_Sanchez/sounds/813394/ | `keeper/catch_2.mp3` |
| Soccer ball kick | Luisa_Sanchez | https://freesound.org/people/Luisa_Sanchez/sounds/813402/ | `ball/kick_2.mp3`, `ball/kick_3.mp3` |
| Soccer net | Luisa_Sanchez | https://freesound.org/people/Luisa_Sanchez/sounds/813410/ | `ball/net_2.mp3` |
| soccer net | Luisa_Sanchez | https://freesound.org/people/Luisa_Sanchez/sounds/816989/ | `ball/net_1.mp3` |
| Glove Catch 12 FF003.aif | martinimeniscus | https://freesound.org/people/martinimeniscus/sounds/164536/ | `keeper/catch_1.mp3` |
| AF Crowd Boo Hiss LOOP.wav | mglennsound | https://freesound.org/people/mglennsound/sounds/678538/ | `crowd/boo_1.mp3` |
| AF Crowd Cheer Clapping Natural Ending.wav | mglennsound | https://freesound.org/people/mglennsound/sounds/678543/ | `crowd/applause_1.mp3`, `crowd/applause_2.mp3` |
| AF Crowd Cheer LOOP .wav | mglennsound | https://freesound.org/people/mglennsound/sounds/678544/ | `crowd/excited_1.mp3` |
| AF Crowd Oof Wince 1.wav | mglennsound | https://freesound.org/people/mglennsound/sounds/678666/ | `crowd/aww_2.mp3` |
| crowd `oh - - disappointed.mp3 | mrrap4food | https://freesound.org/people/mrrap4food/sounds/619007/ | `crowd/aww_1.mp3` |
| Soccer Kick.wav | musita182 | https://freesound.org/people/musita182/sounds/261267/ | `ball/pass_2.mp3` |
| Ball Kick | Nicolas4677 | https://freesound.org/people/Nicolas4677/sounds/446639/ | `ball/pass_1.mp3` |
| Referee whistle sound.wav | Rosa-Orenes256 | https://freesound.org/people/Rosa-Orenes256/sounds/538422/ | `ref/whistle_3.mp3` |
| Soccer stadium Oehh.wav | Sandermotions | https://freesound.org/people/Sandermotions/sounds/494362/ | `crowd/ooh_1.mp3` |
| WHSTMisc_Crowd Whistling With Pitch Movement | ShangusBurger | https://freesound.org/people/ShangusBurger/sounds/764356/ | `crowd/whistles_1.mp3` |
| metal whistle.wav | strongbot | https://freesound.org/people/strongbot/sounds/568995/ | `ref/whistle_1.mp3`, `ref/whistle_2.mp3` |

### OpenGameArt.org

| Œuvre | Auteur | Page source (licence lue) | Fichiers du jeu |
|---|---|---|---|
| Midnight Drive | congusbongus | https://opengameart.org/content/midnight-drive | `music/menu.mp3` |

Fonts, avatars and other resources: see `NOTICE.md`.
<!-- Polices : NOTICE.md (legacy coverage-test marker retained for compatibility). -->
