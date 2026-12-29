# Licences des ressources tierces

Ce registre lisible accompagne le registre machine `src/audio/assets/CREDITS.json` (fichier par fichier : page
source, auteur, licence, date, empreinte SHA-256 du fichier téléchargé, traitement appliqué). Un test
(`tests/audio-assets.test.js`) échoue si un son du jeu n'y figure pas avec une licence CC0, ou s'il manque ici.

## Audio — CC0 1.0 uniquement

Politique : seuls les sons dont la page source indique **CC0 / Creative Commons 0** au moment du téléchargement
sont acceptés (packs Kenney.nl, pages freesound.org « Creative Commons 0 », pages OpenGameArt.org dont la seule
licence est CC0). Licence : [CC0 1.0 Universel](https://creativecommons.org/publicdomain/zero/1.0/) — aucune
attribution n'est exigée ; elle est conservée par traçabilité (TD-005). Sont exclus par principe : Pixabay
(licence propre), les paquets Sonniss GDC (libres de droits mais pas CC0), BBC Sound Effects (RemArc), et tout
extrait d'enregistrement de stade où l'on **entend** une annonce au micro, un nom de club ou un chant à mélodie
reconnaissable.

### Enregistrements de stade réels : hors du jeu tant qu'ils n'ont pas été écoutés

Trois enregistrements CC0 pris dans un vrai stade (Millerntor, FC St. Pauli, Hambourg ; pages freesound 829456 et
829453 ci-dessous) ne sont **pas** dans ce dépôt ni dans le jeu : la licence couvre l'enregistrement, pas une musique
de sono ou un chant reconnaissable que le micro aurait capté. Leurs crédits restent sous « held » dans `CREDITS.json`
et leurs entrées dans `HELD` de `src/audio/manifest.js` ; l'ambiance et la clameur du but sont jouées à leur place
par la synthèse (`crowd.js`, `synth.js`). Les ajouter demande une écoute et un accord explicites de Guillaume.

Téléchargements et lecture des pages de licence : 2026-10-19 (UTC) ; licence d'OpenGameArt « Midnight Drive »
relue le 2026-10-20. Traitement : découpe, boucle à fondu enchaîné, normalisation du niveau, MP3 (paramètres dans `CREDITS.json`).
Chaque son garde un repli procédural (WebAudio, aucun fichier) : le jeu reste sonore si un fichier manque.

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

Polices, avatars et autres ressources : voir `NOTICE.md`.
