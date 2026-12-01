import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { A_ECRIRE, compterAEcrire, ErreurContenu, lireContenu, TEXTES } from '../src/contenu.js';
import { contraste, texteSur } from '../src/couleurs.js';
import { contenuTest, SOURCE_TEST } from './aides.js';

const EXEMPLE = fs.readFileSync(new URL('../contenu/questionnaire.exemple.yaml', import.meta.url), 'utf8');

/** L'erreur d'un contenu altéré : `remplacer` reçoit la source et la rend changée. */
function erreurDe(remplacer) {
  try {
    lireContenu(remplacer(SOURCE_TEST), 'essai');
  } catch (erreur) {
    assert.ok(erreur instanceof ErreurContenu, erreur.message);
    return erreur.message;
  }
  assert.fail('le contenu devait être refusé');
}

test('l’exemple se lit, et chacun de ses textes est à écrire', () => {
  const contenu = lireContenu(EXEMPLE, 'exemple');
  assert.equal(contenu.questions.length, 2);
  assert.equal(compterAEcrire(EXEMPLE), 19);
  assert.ok(contenu.titre.includes(A_ECRIRE));
});

test('l’exemple rempli ne compte plus rien : ses commentaires peuvent nommer l’emplacement', () => {
  assert.ok(EXEMPLE.split('\n').some((l) => l.trimStart().startsWith('#') && l.includes(A_ECRIRE)), 'le cas éprouvé existe');
  const rempli = EXEMPLE.split('\n')
    .map((l) => (l.trimStart().startsWith('#') ? l : l.replaceAll(A_ECRIRE, 'Texte')))
    .join('\n');
  assert.equal(compterAEcrire(rempli), 0);
});

test('le contenu de test : bonne réponse par son rang, sans casse ni accent', () => {
  const contenu = contenuTest();
  assert.equal(contenu.questions[0].bonne, 0, '« bleu » désigne « Bleu »');
  assert.equal(contenu.questions[2].bonne, 1);
  assert.deepEqual(contenu.textes, TEXTES, 'sans section textes, les libellés par défaut');
  assert.equal(contenu.apparence.police, 'Georgia, serif');
  assert.equal(contenu.apparence.couleur, '#0f766e');
  assert.equal(contenu.apparence.texte, '#1f2430', 'une couleur absente prend la valeur par défaut');
});

test('une bonne réponse qui n’est pas un choix : refusée, ligne dite', () => {
  const message = erreurDe((s) => s.replace('bonne: "Quatre"', 'bonne: "Cinq"'));
  assert.match(message, /ligne 21 — questions\[2\]\.bonne : « Cinq » doit être l’un des choix/);
});

test('un verdict sans le vrai score : refusé', () => {
  assert.match(erreurDe((s) => s.replace('{score} bonnes', 'des bonnes')), /verdict : doit contenir \{score\}/);
});

test('une accolade inconnue : refusée', () => {
  assert.match(erreurDe((s) => s.replace('sur {total}', 'sur {totale}')), /verdict : \{totale\} : seules \{score\} et \{total\} sont remplacées/);
});

test('les lignes doivent couvrir le sans-faute, en montant', () => {
  assert.match(erreurDe((s) => s.replace('jusqua: 3', 'jusqua: 2')), /doit dépasser la ligne précédente/);
  assert.match(
    erreurDe((s) => s.replace(/ {2}- jusqua: 3\n {4}texte: "Ligne haute"\n/, '')),
    /lignes : la dernière ligne doit aller jusqu’à 3, le sans-faute/,
  );
});

test('deux choix identiques, à la casse près : refusés', () => {
  assert.match(erreurDe((s) => s.replace('["Oui", "Non"]', '["Oui", "oui", "Non"]')), /deux choix identiques/);
});

test('un logo hors https : refusé', () => {
  for (const adresse of ['http://exemple.test/logo.png', 'javascript:alert(1)', 'logo.png']) {
    assert.match(
      erreurDe((s) => s.replace('apparence:\n', `apparence:\n  logo: "${adresse}"\n`)),
      /apparence\.logo : .* une adresse complète en https:\/\//,
    );
  }
});

test('une police qui sortirait de sa déclaration, ou de sa chaîne : refusée', () => {
  const remplacer = (police) => (s) => s.replace('police: "Georgia, serif"', `police: '${police.replace(/'/g, "''")}'`);
  for (const police of ['Georgia; } :host { display: none', '"Georgia', 'Georgia, "Open Sans', "'Open Sans\"", 'Georgia,']) {
    assert.match(erreurDe(remplacer(police)), /apparence\.police : .* guillemets appariés, sans ; ni accolade/, police);
  }
});

test('une police en noms nus ou entre guillemets appariés : acceptée', () => {
  for (const police of ['inherit', 'Georgia, serif', '"Open Sans", sans-serif', "'Fira Sans Condensed', Arial, sans-serif"]) {
    const contenu = lireContenu(SOURCE_TEST.replace('police: "Georgia, serif"', `police: '${police.replace(/'/g, "''")}'`), 'essai');
    assert.equal(contenu.apparence.police, police);
  }
});

test('une couleur qui n’en est pas une : refusée', () => {
  assert.match(erreurDe((s) => s.replace('"#0f766e"', '"teal"')), /apparence\.couleur : « teal » : une couleur en #rrggbb ou #rgb/);
});

test('un texte illisible sur son fond : refusé, contraste chiffré', () => {
  const message = erreurDe((s) => s.replace('apparence:\n', 'apparence:\n  texte: "#999999"\n'));
  assert.match(message, /apparence\.texte : contraste de 2,8 sur le fond « fond » \(#ffffff\), il faut 4,5/);
});

test('un libellé : remplacé, accolades vérifiées, nom inconnu refusé', () => {
  const avec = (lignes) => SOURCE_TEST.replace('titre:', `textes:\n${lignes}\ntitre:`);
  const contenu = lireContenu(avec('  reponse_precedente: "Votre réponse précédente"'), 'essai');
  assert.equal(contenu.textes.reponse_precedente, 'Votre réponse précédente');
  assert.equal(contenu.textes.resultat, TEXTES.resultat);
  assert.throws(() => lireContenu(avec('  question: "Question {numero}"'), 'essai'), /\{numero\} : seules \{rang\} et \{total\}/);
  assert.throws(() => lireContenu(avec('  bouton: "Go"'), 'essai'), /textes\.bouton : libellé inconnu/);
});

test('le texte d’un bouton plein se lit sur toute couleur', () => {
  for (const fond of ['#808080', '#777777', '#0f766e', '#ffcc00', '#4f46e5', '#ff0000', '#00ff00', '#7f7f7f']) {
    assert.ok(contraste(texteSur(fond), fond) >= 4.5, `${fond} : ${contraste(texteSur(fond), fond)}`);
  }
});
