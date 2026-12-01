# Questionnaire

Un questionnaire à score, en marque blanche, qui se colle dans une page de site.
Une question à la fois ; la réaction à chaque réponse s'affiche au-dessus de la
question suivante ; à la fin, le vrai score, une ligne selon le score, un petit
mot, et « Recommencer ». Les couleurs, la police, le logo et les libellés se
règlent ; le contenu s'écrit dans un fichier YAML.

Aucun serveur : un bloc HTML d'une douzaine de kilo-octets, un script et son
contenu. Rien ne quitte le navigateur — ni cookie, ni stockage, et aucune
requête hors le logo s'il y en a un — et recharger la page, c'est
recommencer.

## Construire

Node 22.22.2 ou plus récent dans la branche 22, 24.15.0 ou plus récent dans la branche 24, ou 26 et au-delà ; ni 23 ni 25. C'est la plage que jsdom, qui fait tourner les tests, prend en charge (`engines` de `package.json`).

```sh
npm install
cp contenu/questionnaire.exemple.yaml contenu/questionnaire.yaml   # puis le remplir
npm run construire
npm test
```

`npm run construire` écrit deux fichiers dans `dist/` :

- `bloc.html`, à coller dans la page (§ Coller dans Odoo) ;
- `apercu.html`, la même chose dans une page autonome : l'ouvrir dans un
  navigateur pour essayer avant de coller.

Un contenu posé ailleurs se construit en donnant son chemin, et `--brouillon`
s'y ajoute au besoin :

```sh
npm run construire -- chemin/vers/questionnaire.yaml
```

Le contenu réel n'est jamais commité : tout fichier `.yaml` ou `.yml` est
ignoré, où qu'il soit, sauf l'exemple et celui des tests, et `dist/` aussi.

## Le contenu

Tout tient dans `contenu/questionnaire.yaml`, dont l'exemple commente chaque
champ. Un fichier faux ne construit rien, et l'erreur nomme la ligne.

- `bonne` recopie l'un des `choix`, sans souci de casse ni d'accent ;
- `verdict` porte `{score}`, le nombre de réponses justes, et peut porter
  `{total}` ;
- `lignes` montent : chacune vaut jusqu'à son `jusqua` compris, et la dernière
  couvre le sans-faute ;
- `apparence` : la couleur principale, une seconde (réponse à côté, petit mot),
  le texte, le fond, la police (`inherit` prend celle du site), l'arrondi, la
  largeur, un logo en `https://`. Les couleurs s'écrivent `#rrggbb` ou `#rgb`.
  Le questionnaire a son propre fond, `fond` : lui donner la couleur de la page
  pour qu'il s'y fonde. Le texte doit se lire sur chaque fond : la
  construction refuse un contraste sous 4,5 et dit lequel ;
- `textes` remplace les libellés de l'interface, tutoyés par défaut.

Tant qu'il reste un `[À ÉCRIRE]`, seul `npm run construire -- --brouillon`
construit, pour un aperçu : un bloc collé publierait l'emplacement.

## Coller dans Odoo

Mesuré sur Odoo 19, interface en anglais ; les libellés français n'ont pas été
relevés.

On colle le fichier `dist/bloc.html` **en entier**, une douzaine de milliers de
caractères. Sous Windows, cette commande le met dans le presse-papiers :

```powershell
Get-Content -Raw -Encoding UTF8 dist\bloc.html | Set-Clipboard
```

Un collage complet commence par l'élément hôte et finit par la fermeture du
script :

```html
<div id="questionnaire-…" class="questionnaire-hote">Le questionnaire s’affiche ici, sur la page publiée.</div>
<script>
(function () {
…
})();
</script>
```

1. Ouvrir la page dans le site, puis **Edit**.
2. Onglet **Blocks**, section **Inner Content** : glisser **Embed Code** dans
   la page.
3. Le bloc sélectionné, onglet **Style**, ligne **Code** : **Edit**.
4. Dans la fenêtre, Ctrl+A pour sélectionner le texte d'exemple d'Odoo, Ctrl+V
   pour coller le bloc, puis **Save** dans la fenêtre.
5. **Save** en haut à droite, pour la page.

En mode édition, le bloc affiche « Le questionnaire s’affiche ici, sur la page
publiée. » : Odoo n'exécute pas les scripts dans l'éditeur, c'est attendu. Le
questionnaire paraît dès la sortie de l'édition.

Pour le modifier : reconstruire, puis refaire les étapes 3 à 5 en remplaçant
tout le code.

Le questionnaire vit dans une racine fantôme : la feuille du site ne le restyle
pas, et la sienne ne touche pas au site. Seule la police passe, si
`apparence.police` vaut `inherit`.

## Sinon, l'héberger

Si le bloc de code n'est pas permis sur le site, `dist/apercu.html` se sert
tel quel, comme un fichier statique, et s'intègre par une iframe :

```html
<iframe src="https://…/questionnaire.html" title="Questionnaire" loading="lazy"
        style="width: 100%; height: 48rem; border: 0"></iframe>
```

La hauteur est fixe : elle se règle sur la page la plus longue, souvent le
résultat.

## Ce qu'il ne fait pas

- Aucun classement, aucun compte : rien n'est envoyé nulle part.
- Les bonnes réponses sont dans le code source de la page : quiconque l'ouvre
  les lit. C'est un jeu, pas un examen.
- La progression ne se garde pas : recharger, c'est recommencer.
- Le logo, s'il y en a un, est la seule ressource chargée, depuis l'adresse
  donnée : son hôte voit l'adresse IP du visiteur, pas la page, puisqu'il est
  chargé sans référent.

## Vérifié

- `npm test` : le contenu et ses refus, le bloc, le moteur joué dans jsdom ;
  sans réseau. Chaque garde du moteur a été sabotée une fois, et un test l'a
  vue tomber.
- Le 2026-12-01, sur l'image officielle `odoo:19` : le geste du § Coller dans
  Odoo rejoué dans Chrome, page enregistrée, questionnaire joué par un visiteur
  non connecté sur PC et sur mobile, sans erreur ; le code rouvert dans
  l'éditeur est identique au bloc.
- Pas essayé : Odoo 17 et 18, une instance Odoo Online, l'interface en
  français.

## Licence

MIT, voir `LICENSE`.
