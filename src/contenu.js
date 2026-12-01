import fs from 'node:fs';
import YAML from 'yaml';
import { contraste, melanger } from './couleurs.js';

/**
 * Le contenu du questionnaire : un fichier YAML, lu et validé avant toute
 * construction. Un fichier faux ne construit rien, et l'erreur dit la ligne.
 */

export const A_ECRIRE = '[À ÉCRIRE]';

export class ErreurContenu extends Error {}

/** Les libellés de l'interface, écrits faute d'énoncé : chacun se remplace. */
export const TEXTES = {
  question: 'Question {rang} sur {total}',
  reponse_precedente: 'Ta réponse précédente',
  resultat: 'Résultat',
  recommencer: 'Recommencer',
  attente: 'Le questionnaire s’affiche ici, sur la page publiée.',
};

/** Les accolades que chaque libellé peut porter. */
const ACCOLADES = { question: ['rang', 'total'] };

export const APPARENCE = {
  couleur: '#4f46e5',
  seconde: '#b7791f',
  texte: '#1f2430',
  fond: '#ffffff',
  police: 'inherit',
  arrondi: 14,
  largeur: 44,
};

/**
 * Les fonds sur lesquels le texte se pose : chacun est un mélange calculé ici,
 * pas par le navigateur, pour que le contraste vérifié soit celui affiché.
 */
export const TEINTES = {
  carte: { de: 'couleur', part: 0.07 },
  juste: { de: 'couleur', part: 0.1 },
  faux: { de: 'seconde', part: 0.12 },
  mot: { de: 'seconde', part: 0.12 },
};

const COULEUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
// Une famille de polices CSS, nom par nom entre les virgules : nu, ou entre
// guillemets appariés. Ni point-virgule ni accolade, et pas de guillemet seul,
// qui ouvrirait une chaîne CSS jusqu'à la déclaration suivante.
const NOM_DE_POLICE = /^(?:[\p{L}\p{N} -]+|"[\p{L}\p{N} -]+"|'[\p{L}\p{N} -]+')$/u;
const estUnePolice = (valeur) => valeur.length <= 200 && valeur.split(',').every((nom) => NOM_DE_POLICE.test(nom.trim()));

/** Compare deux textes sans casse, sans accents, sans ponctuation. */
export function normaliser(texte) {
  return String(texte)
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function chargerContenu(fichier) {
  let source;
  try {
    source = fs.readFileSync(fichier, 'utf8');
  } catch (erreur) {
    throw new ErreurContenu(`Le contenu est illisible : ${fichier} (${erreur.code ?? erreur.message})`);
  }
  return lireContenu(source, fichier);
}

/**
 * Le nombre d'emplacements encore à écrire, dans les valeurs seulement : les
 * commentaires du fichier ont le droit d'en parler.
 */
export function compterAEcrire(source) {
  const compter = (valeur) => {
    if (typeof valeur === 'string') return valeur.split(A_ECRIRE).length - 1;
    if (valeur && typeof valeur === 'object') return Object.values(valeur).reduce((n, v) => n + compter(v), 0);
    return 0;
  };
  return compter(YAML.parse(source));
}

export function lireContenu(source, nom = 'contenu') {
  const compteur = new YAML.LineCounter();
  const doc = YAML.parseDocument(source, { prettyErrors: true, uniqueKeys: true, lineCounter: compteur });
  if (doc.errors.length) {
    throw new ErreurContenu(`${nom} n'est pas un YAML valide :\n${doc.errors[0].message}`);
  }
  return valider(doc.toJS() ?? {}, nom, localiser(doc, compteur));
}

/**
 * La ligne d'un chemin comme `questions[1].bonne`. Une clé absente se situe à
 * la ligne de la section qui aurait dû la porter.
 */
function localiser(doc, compteur) {
  return (chemin) => {
    const morceaux = [];
    for (const [, cle, rang] of chemin.matchAll(/([^.[\]]+)|\[(\d+)\]/g)) {
      morceaux.push(rang !== undefined ? Number(rang) : cle);
    }
    for (let n = morceaux.length; n > 0; n--) {
      const noeud = doc.getIn(morceaux.slice(0, n), true);
      if (noeud?.range) return compteur.linePos(noeud.range[0]).line;
    }
    return null;
  };
}

function valider(brut, nom, ligneDe) {
  const erreurs = [];
  const signaler = (chemin, message) => {
    const ligne = ligneDe(chemin);
    erreurs.push(`${ligne ? `ligne ${ligne} — ` : ''}${chemin} : ${message}`);
  };

  const texte = (valeur, chemin, { optionnel = false } = {}) => {
    if (valeur === undefined || valeur === null || valeur === '') {
      if (!optionnel) signaler(chemin, 'manquant');
      return null;
    }
    if (typeof valeur !== 'string' && typeof valeur !== 'number') {
      signaler(chemin, 'doit être un texte');
      return null;
    }
    return String(valeur).trim();
  };

  const liste = (valeur, chemin, { min = 0 } = {}) => {
    if (valeur === undefined || valeur === null) {
      if (min > 0) signaler(chemin, 'manquant');
      return [];
    }
    if (!Array.isArray(valeur)) {
      signaler(chemin, 'doit être une liste');
      return [];
    }
    if (valeur.length < min) signaler(chemin, `au moins ${min} élément${min > 1 ? 's' : ''}`);
    return valeur;
  };

  const objet = (valeur, chemin, { optionnel = false } = {}) => {
    if (valeur === undefined || valeur === null) {
      if (!optionnel) signaler(chemin, 'manquant');
      return {};
    }
    if (typeof valeur !== 'object' || Array.isArray(valeur)) {
      signaler(chemin, 'doit être une section');
      return {};
    }
    return valeur;
  };

  // Des accolades remplacées : celles permises, et elles seules.
  const accolades = (valeur, chemin, permises, obligatoires = []) => {
    if (valeur === null) return;
    for (const cle of obligatoires) {
      if (!valeur.includes(`{${cle}}`)) signaler(chemin, `doit contenir {${cle}}`);
    }
    const inconnue = [...valeur.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]).find((n) => !permises.includes(n));
    if (inconnue !== undefined) {
      const liste = permises.length ? permises.map((p) => `{${p}}`).join(' et ') : 'aucune';
      signaler(chemin, `{${inconnue}} : seules ${liste} sont remplacées`);
    }
  };

  // Une image en https seulement : un « javascript: » ou un « http: » ne
  // passe pas, même écrit par erreur.
  const lien = (valeur, chemin) => {
    const adresse = texte(valeur, chemin, { optionnel: true });
    if (adresse === null) return null;
    let url = null;
    try {
      url = new URL(adresse);
    } catch {
      // traité ci-dessous
    }
    if (!url || url.protocol !== 'https:' || /\s/.test(adresse)) {
      signaler(chemin, `« ${adresse} » : une adresse complète en https://`);
      return null;
    }
    return url.href;
  };

  const nombre = (valeur, chemin, defaut, min, max) => {
    if (valeur === undefined || valeur === null) return defaut;
    if (typeof valeur !== 'number' || !Number.isFinite(valeur) || valeur < min || valeur > max) {
      signaler(chemin, `un nombre entre ${min} et ${max}`);
      return defaut;
    }
    return valeur;
  };

  const racine = objet(brut, nom);

  // --- L'apparence.
  const a = objet(racine.apparence, 'apparence', { optionnel: true });
  const couleur = (cle) => {
    const valeur = texte(a[cle], `apparence.${cle}`, { optionnel: true });
    if (valeur === null) return APPARENCE[cle];
    if (!COULEUR.test(valeur)) {
      signaler(`apparence.${cle}`, `« ${valeur} » : une couleur en #rrggbb ou #rgb`);
      return APPARENCE[cle];
    }
    return valeur.toLowerCase();
  };
  const police = texte(a.police, 'apparence.police', { optionnel: true }) ?? APPARENCE.police;
  if (!estUnePolice(police)) {
    signaler('apparence.police', `« ${police} » : des noms séparés par des virgules, nus ou entre guillemets appariés, sans ; ni accolade`);
  }
  const apparence = {
    couleur: couleur('couleur'),
    seconde: couleur('seconde'),
    texte: couleur('texte'),
    fond: couleur('fond'),
    police,
    arrondi: nombre(a.arrondi, 'apparence.arrondi', APPARENCE.arrondi, 0, 40),
    largeur: nombre(a.largeur, 'apparence.largeur', APPARENCE.largeur, 20, 90),
    logo: lien(a.logo, 'apparence.logo'),
    logoAlt: texte(a.logo_alt, 'apparence.logo_alt', { optionnel: true }) ?? '',
  };
  // Le texte se lit sur chaque fond, ou rien ne se construit : 4,5, le seuil
  // WCAG du texte courant.
  const fonds = { fond: apparence.fond };
  for (const [cle, { de, part }] of Object.entries(TEINTES)) fonds[cle] = melanger(apparence[de], apparence.fond, part);
  for (const [cle, fond] of Object.entries(fonds)) {
    const c = contraste(apparence.texte, fond);
    if (c < 4.5) {
      const virgule = (x) => x.toFixed(1).replace('.', ',');
      signaler('apparence.texte', `contraste de ${virgule(c)} sur le fond « ${cle} » (${fond}), il faut 4,5`);
    }
  }
  apparence.fonds = fonds;

  // --- Les libellés.
  const t = objet(racine.textes, 'textes', { optionnel: true });
  const textes = {};
  for (const [cle, defaut] of Object.entries(TEXTES)) {
    textes[cle] = texte(t[cle], `textes.${cle}`, { optionnel: true }) ?? defaut;
    accolades(textes[cle], `textes.${cle}`, ACCOLADES[cle] ?? []);
  }
  const inconnu = Object.keys(t).find((cle) => !(cle in TEXTES));
  if (inconnu !== undefined) signaler(`textes.${inconnu}`, `libellé inconnu ; ceux-ci existent : ${Object.keys(TEXTES).join(', ')}`);

  // --- Les questions.
  const questions = liste(racine.questions, 'questions', { min: 1 }).map((q, i) => {
    const c = `questions[${i}]`;
    const o = objet(q, c);
    const choix = liste(o.choix, `${c}.choix`, { min: 2 }).map((x, j) => texte(x, `${c}.choix[${j}]`));
    const normes = choix.filter(Boolean).map(normaliser);
    if (new Set(normes).size !== normes.length) signaler(`${c}.choix`, 'deux choix identiques');
    const bonne = texte(o.bonne, `${c}.bonne`);
    const rangBonne = bonne === null ? -1 : choix.findIndex((x) => x !== null && normaliser(x) === normaliser(bonne));
    if (bonne !== null && rangBonne < 0) signaler(`${c}.bonne`, `« ${bonne} » doit être l’un des choix`);
    return {
      question: texte(o.question, `${c}.question`),
      choix,
      bonne: rangBonne,
      juste: texte(o.juste, `${c}.juste`),
      faux: texte(o.faux, `${c}.faux`),
    };
  });

  // Les lignes du résultat, du plus petit score au plus grand : chacune vaut
  // jusqu'à son score compris, et la dernière doit couvrir le sans-faute.
  let precedent = -1;
  const lignes = liste(racine.lignes, 'lignes', { min: 1 }).map((l, i) => {
    const c = `lignes[${i}]`;
    const o = objet(l, c);
    const jusqua = o.jusqua;
    if (!Number.isInteger(jusqua) || jusqua < 0) signaler(`${c}.jusqua`, 'un nombre entier, au moins 0');
    else if (jusqua <= precedent) signaler(`${c}.jusqua`, 'doit dépasser la ligne précédente');
    else precedent = jusqua;
    return { jusqua, texte: texte(o.texte, `${c}.texte`) };
  });
  if (lignes.length && questions.length && precedent < questions.length) {
    signaler('lignes', `la dernière ligne doit aller jusqu’à ${questions.length}, le sans-faute`);
  }

  // Le verdict dit le vrai score : {score} y est obligatoire.
  const verdict = texte(racine.verdict, 'verdict');
  accolades(verdict, 'verdict', ['score', 'total'], ['score']);

  const contenu = {
    titre: texte(racine.titre, 'titre'),
    introduction: texte(racine.introduction, 'introduction', { optionnel: true }),
    questions,
    verdict,
    lignes,
    mot: texte(racine.mot, 'mot', { optionnel: true }),
    textes,
    apparence,
  };

  if (erreurs.length) {
    throw new ErreurContenu(`${nom} — ${erreurs.length} erreur${erreurs.length > 1 ? 's' : ''} :\n- ${erreurs.join('\n- ')}`);
  }
  return contenu;
}
