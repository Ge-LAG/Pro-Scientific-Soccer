# Étude : joueurs 3D réalistes (ForgeGUI)

Étude de faisabilité, menée hors du jeu le 26/12/2026. Aucun code du jeu n'a été modifié.

## Conclusion

Faisable. Un corps réaliste généré par ForgeGUI peut être attaché au squelette actuel du jeu et rejouer les
animations existantes sans les réécrire. La difficulté n'est pas l'animation, c'est le créateur de personnage.

## Prototype

- Modèle : sportif en pied généré par ForgeGUI (joueur de tennis d'un autre projet du PO, pose en A), utilisé
  uniquement comme échantillon de mesure. La génération d'un footballeur dédié a été refusée faute de crédits
  (4 000 demandés, 16 disponibles).
- Méthode : 6 articulations relevées sur le maillage (hanche, genou, cheville, épaule, coude, poignet, symétrisées),
  matrices de liaison calculées depuis la pose en A, poids de peau calculés par fonctions douces, puis
  `createAnimator` de `src/three/visual/avatar/anim.js` appelé tel quel.
- Poses regardées : repos, course, sprint, frappe, passement de jambes, roulette, tacle, plongeon, célébration.
  Contrôle sur images fixes ; ni le mouvement continu ni les autres gestes n'ont été regardés.

## Mesures

Fichier : 7,8 Mo à la livraison ; trois versions allégées (textures WebP).

| Version | Triangles | Poids |
|---|---|---|
| complète | 15 506 | 599 Ko |
| moyenne | 6 975 | 387 Ko |
| lointaine | 3 101 | 173 Ko |

Dix joueurs, scène de test simple, ombres comprises, rendu logiciel (pas de vraie carte graphique) :

| Joueurs | Triangles | Appels de dessin | Temps par image |
|---|---|---|---|
| avatars actuels (high) | 272 352 | 41 | 183 ms |
| réaliste, complète | 310 122 | 21 | 247 ms |
| réaliste, moyenne | 139 502 | 21 | 177 ms |
| réaliste, lointaine | 62 022 | 21 | 133 ms |

## Limites constatées

- Le visage est peint sur un maillage d'un seul bloc : pas de clignement, de regard ni de bouche animée.
- La version lointaine déforme le visage de près : à réserver aux vues éloignées.
- Recoloration du maillot par détection des zones blanches : elle marche, avec des taches. Il faut un masque propre.
- Le prototype n'a ni dossard, ni numéro, ni contour lumineux.
- Coiffures, formes de visage, tenues et accessoires du créateur ne s'appliquent pas à un modèle généré d'un bloc.

## Options

- **A. Corps réaliste + têtes et tenues modulaires, sur notre squelette (recommandée).** Garde les animations ; demande
  de reconstruire une partie du créateur.
- **B. Squelette et animations de ForgeGUI.** Écartée : il faudrait convertir ou refaire les gestes techniques.
- **C. Améliorer les avatars actuels.** Garde tout le créateur ; gain de réalisme limité.

Piste pour les visages de A : les données MakeHuman (fichier de licence CC0 dans le paquet `anny`) contiennent des
déformations paramétriques du nez, des yeux, de la tête et du menton, plus des expressions. Non testé.

## Étape suivante proposée

Un pilote : un footballeur en tenue unie (4 000 crédits, tarif « standard » constaté), visible dans l'Arène derrière
un réglage, avatars actuels conservés par défaut.

## Non vérifié

Fluidité sur une vraie machine, rendu dans le vrai stade, conditions commerciales de ForgeGUI, coût des autres
opérations (allègement, squelette).
