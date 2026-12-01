import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireBloc, construirePage, enLitteral, variables } from '../src/bloc.js';
import { contenuTest, scriptDuBloc } from './aides.js';

// Le code du moteur, sans ses commentaires, qui ont le droit de dire ce qu'il ne fait pas.
const MOTEUR = fs
  .readFileSync(new URL('../src/moteur.js', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

test('le script du bloc ne porte ni chevron ni esperluette', () => {
  // Odoo range le bloc dans une vue XML : ces trois caractères s'y échappent.
  const script = scriptDuBloc(construireBloc(contenuTest()));
  const trouves = [...script.matchAll(/[<>&]/g)].map((m) => script.slice(Math.max(0, m.index - 30), m.index + 10));
  assert.deepEqual(trouves, []);
});

test('un seul script, et il est le dernier élément du bloc', () => {
  const bloc = construireBloc(contenuTest());
  assert.equal(bloc.split('<script').length - 1, 1);
  assert.match(bloc, /<\/script>\n$/);
});

test('les littéraux JSON échappent chevrons, esperluettes et séparateurs de ligne', () => {
  const sep = String.fromCharCode(0x2028);
  const litteral = enLitteral({ t: `</script>&${sep}` });
  assert.doesNotMatch(litteral, /[<>&]/);
  assert.ok(!litteral.includes(sep));
  assert.deepEqual(JSON.parse(litteral), { t: `</script>&${sep}` });
});

test('le navigateur ne reçoit que ce qu’il affiche', () => {
  const script = scriptDuBloc(construireBloc(contenuTest()));
  // Les couleurs entrent par la feuille, pas par le contenu ; le fichier source n'entre pas.
  assert.doesNotMatch(script, /"fonds"/);
  assert.doesNotMatch(script, /questionnaire-test\.yaml/);
});

test('rien ne quitte la page : ni requête, ni cookie, ni stockage', () => {
  for (const interdit of ['fetch', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'cookie', 'localStorage', 'sessionStorage', 'indexedDB', 'innerHTML', 'eval', 'Function(']) {
    assert.ok(!MOTEUR.includes(interdit), `le moteur emploie ${interdit}`);
  }
});

test('une même construction donne le même bloc ; un autre contenu, un autre hôte', () => {
  const a = construireBloc(contenuTest());
  assert.equal(construireBloc(contenuTest()), a);
  const autre = contenuTest().titre;
  const c = contenuTest();
  c.titre = `${autre} bis`;
  const id = (bloc) => /id="([^"]+)"/.exec(bloc)[1];
  assert.notEqual(id(construireBloc(c)), id(a));
});

test('la feuille reçoit l’apparence en variables, texte sur couleur lisible', () => {
  const v = variables(contenuTest().apparence);
  assert.match(v, /--q-couleur: #0f766e;/);
  assert.match(v, /--q-sur-couleur: #ffffff;/);
  assert.match(v, /--q-police: Georgia, serif;/);
  assert.match(v, /--q-fond-carte: #[0-9a-f]{6};/);
});

test('la page autonome : langue, encodage, fenêtre, pas d’indexation', () => {
  const page = construirePage(contenuTest());
  assert.match(page, /^<!doctype html>/);
  assert.match(page, /<html lang="fr">/);
  assert.match(page, /<meta charset="utf-8">/);
  assert.match(page, /<meta name="viewport"/);
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.match(page, /<title>Le test des tests<\/title>/);
});

test('le dépôt ne nomme personne : le code, l’exemple et les tests sont neutres', () => {
  // La marque blanche : aucune adresse en dur, aucun domaine propre à un site.
  const fichiers = ['../src/moteur.js', '../src/style.css', '../src/bloc.js', '../src/contenu.js', '../contenu/questionnaire.exemple.yaml'];
  for (const f of fichiers) {
    const texte = fs.readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(texte, /https?:\/\/(?!…)[a-z0-9]/i, `${f} porte une adresse`);
  }
});
