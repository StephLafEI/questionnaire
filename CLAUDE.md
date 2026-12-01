Un questionnaire à score en marque blanche : un bloc HTML qui se colle dans une page de site — Odoo d'abord —, sans serveur. Le contenu s'écrit en YAML, `npm run construire` fait le bloc.

## Marque blanche
**Le dépôt est public** (#5) : tout ce qui s'y écrit se publie, code, commit, issue, PR et commentaire compris.
Le dépôt ne nomme personne : ni la personne pour qui un questionnaire est construit, ni son site, ni sa marque — ni la marque de celui qui le construit. Pas dans le code, l'exemple, les tests, et pas davantage dans un commit, une issue ou une PR. L'auteur et le co-auteur d'un commit sont des métadonnées, pas du contenu. Une seule exception, nommée : `LICENSE` porte son titulaire, Lafargue Stéphane EI, par décision (#5).
Aucun lien ni courriel en dur : un test le vérifie. Les noms, eux, se relisent avant chaque commit — un test ne peut pas les lister sans les écrire.
Le contenu réel ne se commite jamais, où qu'il soit posé : `*.yaml` et `*.yml` sont ignorés partout, sauf l'exemple et celui des tests, et `dist/` aussi. Le glob compte plus que le nom.

## Textes
Aucun texte de contenu ne s'invente : l'exemple porte `[À ÉCRIRE]`, et la construction refuse d'en livrer un sans `--brouillon`. Un texte fourni ne se réécrit pas sans demande.
Les libellés de l'interface (`TEXTES` de `src/contenu.js`) sont écrits faute d'énoncé, en tutoyant, et chacun se remplace par `textes:`.
Une réponse à côté n'est jamais un échec : une réaction, puis la suite. La réaction est un bandeau fin, étiqueté « Ta réponse précédente », au-dessus de la question suivante : en carte juste avant la question, elle se lisait comme elle.

## Invariants
Rien ne quitte le navigateur : ni cookie, ni stockage, et aucune requête hors le logo, chargé sans référent. Le contenu ne passe jamais par une API qui lit du HTML (`innerHTML` et ses cousins) : un texte reste du texte. Un test liste ce que le moteur n'emploie pas, et la seule adresse qu'il charge.
Le script du bloc ne porte ni `<`, ni `>`, ni `&`. Odoo range le bloc dans une vue XML qui les échappe ; Odoo 19 les rend intacts à l'affichage, mesuré le 2026-12-01 avec un script témoin — c'est donc une marge, pour les autres versions et les autres chemins. Le contenu et la feuille entrent par `enLitteral`, qui les échappe en Unicode ; le moteur s'écrit sans fonction fléchée, sans comparaison par chevron, sans `&&`. Un test lit le bloc construit.
Le rendu vit dans une racine fantôme : la feuille du site n'y entre pas. Ce qui s'hérite y est reposé — Odoo centre son bloc de code par défaut, d'où `text-align: left` sur `:host`.
Le texte se lit sur chaque fond, ou rien ne se construit : contraste d'au moins 4,5, calculé sur les teintes mêmes que la feuille reçoit (`TEINTES`), jamais sur un `color-mix` du navigateur. Le questionnaire a son propre fond, `fond` : aucun texte ne se pose sur la page du site, dont la construction ne connaît pas la couleur. Le texte d'une pastille pleine est noir ou blanc, le mieux lisible.
Un double clic ne répond pas à la question suivante : le deuxième clic (`detail` supérieur à 1) et tout clic dans les 350 ms d'un rendu après réponse sont ignorés. Au chargement, aucune garde.
Les bonnes réponses partent au navigateur : c'est un jeu, pas un examen, et le README le dit.

## Vérifier
`npm test` — jsdom, sans réseau. Un test qui passe se double, quand c'est possible, d'un sabotage du code qui le fait échouer.
Un changement de rendu se regarde dans un vrai Chrome, dans une page qui imite le bloc d'Odoo (texte centré, feuille hostile), sur PC et sur mobile.
Un changement du bloc ou du moteur se rejoue dans Odoo : image officielle `odoo:<version>` et `postgres` jetables, module `website`, le geste du README § Coller dans Odoo dans l'éditeur, puis la page publiée jouée hors connexion. Dire quelle version a été jouée, et lesquelles non.
