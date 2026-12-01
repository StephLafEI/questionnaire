import crypto from 'node:crypto';
import fs from 'node:fs';
import { melanger, texteSur } from './couleurs.js';

/**
 * Le bloc à coller : un élément hôte, qui porte le texte d'attente, et un
 * script qui y pose le questionnaire. Le même bloc fait la page autonome.
 *
 * Le contenu et la feuille entrent dans le script en littéraux JSON, où
 * chevrons et esperluettes s'écrivent en échappement Unicode (barre oblique
 * inverse, u, quatre chiffres) : le bloc traverse ainsi l'XML d'une page
 * Odoo sans qu'un caractère y change, et un texte du contenu ne ferme jamais
 * la balise du script. Odoo 19 stocke ces caractères échappés et les rend
 * intacts (mesuré) : c'est une marge, pas un correctif.
 */

const ICI = new URL('.', import.meta.url);
const lire = (nom) => fs.readFileSync(new URL(nom, ICI), 'utf8');

// Les deux séparateurs de ligne Unicode aussi : un vieux moteur JavaScript
// les lit comme des fins de ligne au milieu d’une chaîne.
const A_ECHAPPER = new RegExp(`[<>&${String.fromCharCode(0x2028, 0x2029)}]`, 'g');

/** JSON sûr dans un script, et sans chevron ni esperluette. */
export function enLitteral(valeur) {
  return JSON.stringify(valeur).replace(A_ECHAPPER, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

function echapperHtml(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function rgba(hex, alpha) {
  const h = hex.slice(1).length === 3 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, v, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${v}, ${b}, ${alpha})`;
}

/** Les variables de la feuille, depuis l'apparence validée. */
export function variables(apparence) {
  const v = {
    couleur: apparence.couleur,
    'sur-couleur': texteSur(apparence.couleur),
    seconde: apparence.seconde,
    texte: apparence.texte,
    fond: apparence.fond,
    'fond-carte': apparence.fonds.carte,
    'fond-juste': apparence.fonds.juste,
    'fond-faux': apparence.fonds.faux,
    'fond-mot': apparence.fonds.mot,
    bord: melanger(apparence.couleur, apparence.fond, 0.45),
    ombre: rgba(apparence.texte, 0.45),
    police: apparence.police,
    arrondi: `${apparence.arrondi}px`,
    largeur: `${apparence.largeur}rem`,
  };
  return `:host {\n${Object.entries(v).map(([cle, valeur]) => `  --q-${cle}: ${valeur};`).join('\n')}\n}\n`;
}

/** Ce que le navigateur reçoit du contenu : ni plus, ni moins. */
function pourLeNavigateur(contenu) {
  const { titre, introduction, questions, verdict, lignes, mot, textes, apparence } = contenu;
  return {
    titre,
    introduction,
    questions,
    verdict,
    lignes,
    mot,
    textes,
    apparence: { logo: apparence.logo, logoAlt: apparence.logoAlt },
  };
}

export function construireBloc(contenu) {
  const donnees = pourLeNavigateur(contenu);
  const style = variables(contenu.apparence) + lire('style.css');
  const moteur = lire('moteur.js').trim();
  // Un identifiant tiré du contenu : deux questionnaires sur une page ne se
  // confondent pas, et une même construction donne le même bloc.
  const id = `questionnaire-${crypto.createHash('sha256').update(enLitteral(donnees) + style + moteur).digest('hex').slice(0, 12)}`;
  const script = `(function () {\n${moteur}\nquestionnaire(document.getElementById(${enLitteral(id)}), ${enLitteral(donnees)}, ${enLitteral(style)});\n})();`;
  return `<div id="${id}" class="questionnaire-hote">${echapperHtml(contenu.textes.attente)}</div>\n<script>\n${script}\n</script>\n`;
}

/** La page autonome : pour l'aperçu, ou pour l'héberger et l'intégrer en iframe. */
export function construirePage(contenu, bloc = construireBloc(contenu)) {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${echapperHtml(contenu.titre)}</title>
<style>
  body { margin: 0; padding: 2rem 1rem; background: #f3f4f6; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; }
</style>
</head>
<body>
${bloc}</body>
</html>
`;
}
