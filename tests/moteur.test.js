import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrir } from './aides.js';

test('la première question : titre, introduction, compteur, choix ; aucun bandeau', () => {
  const { racine, texte, $, $$ } = ouvrir();
  assert.ok(racine, 'le questionnaire vit dans une racine fantôme');
  assert.equal(texte('.titre'), 'Le test des tests');
  assert.deepEqual(
    $$('.introduction').map((p) => p.textContent),
    ['Trois questions.', "Aucune n'est piégée."],
  );
  assert.equal(texte('.rang'), 'Question 1 sur 3');
  assert.equal(texte('.question'), 'Quelle couleur a le ciel ?');
  assert.deepEqual($$('.choix-bouton').map((b) => b.textContent), ['Bleu', 'Vert', 'À carreaux']);
  assert.equal($('.bandeau'), null);
  assert.ok($$('.choix-bouton').every((b) => b.type === 'button'), 'aucun bouton ne soumet un formulaire du site');
});

test('une réponse juste : la réaction en bandeau étiqueté, au-dessus de la question suivante', () => {
  const { choisir, texte, $, racine } = ouvrir();
  choisir('Bleu');
  assert.ok($('.bandeau-juste'));
  assert.equal(texte('.bandeau-etiquette'), 'Ta réponse précédente');
  assert.equal(texte('.bandeau-texte'), 'Réaction juste 1');
  assert.equal(texte('.rang'), 'Question 2 sur 3');
  assert.equal(racine.firstElementChild.nextElementSibling.firstElementChild, $('.bandeau'), 'le bandeau vient avant tout');
  assert.equal($('.introduction'), null, 'l’introduction ne vaut que pour la première question');
  assert.equal(racine.activeElement, $('.bandeau'), 'le focus suit, sur la réaction');
});

test('une réponse à côté : une réaction, jamais un échec, et la suite vient', () => {
  const { choisir, texte, $ } = ouvrir();
  choisir('Vert');
  assert.ok($('.bandeau-faux'));
  assert.equal(texte('.bandeau-texte'), 'Réaction fausse 1');
  assert.equal(texte('.rang'), 'Question 2 sur 3');
});

test('le résultat dit le vrai score, la ligne qui va avec, le petit mot', () => {
  const { choisir, texte, $ } = ouvrir();
  choisir('Bleu');
  choisir('Oui');
  choisir('Quatre');
  assert.equal(texte('.bandeau-texte'), 'Réaction juste 3', 'la dernière réaction reste visible');
  assert.equal(texte('.pastille'), 'Résultat');
  assert.equal(texte('.verdict'), 'Tu as 2 bonnes réponses sur 3.');
  assert.equal(texte('.ligne'), 'Ligne moyenne');
  assert.equal(texte('.mot'), 'Le petit mot.');
  assert.equal($('.choix-bouton'), null);
});

test('chaque score a sa ligne, du zéro au sans-faute', () => {
  const parcours = {
    0: ['Vert', 'Oui', 'Trois'],
    1: ['Bleu', 'Oui', 'Trois'],
    2: ['Bleu', 'Non', 'Trois'],
    3: ['Bleu', 'Non', 'Quatre'],
  };
  const attendues = { 0: 'Ligne basse', 1: 'Ligne basse', 2: 'Ligne moyenne', 3: 'Ligne haute' };
  for (const [score, reponses] of Object.entries(parcours)) {
    const { choisir, texte } = ouvrir();
    for (const r of reponses) choisir(r);
    assert.equal(texte('.verdict'), `Tu as ${score} bonnes réponses sur 3.`);
    assert.equal(texte('.ligne'), attendues[score], `score ${score}`);
  }
});

test('recommencer : la première question, sans bandeau, score remis à zéro', () => {
  const { choisir, cliquer, texte, $ } = ouvrir();
  for (const r of ['Bleu', 'Non', 'Quatre']) choisir(r);
  cliquer($('.recommencer'));
  assert.equal(texte('.rang'), 'Question 1 sur 3');
  assert.equal($('.bandeau'), null);
  for (const r of ['Vert', 'Oui', 'Trois']) choisir(r);
  assert.equal(texte('.verdict'), 'Tu as 0 bonnes réponses sur 3.');
});

test('un double clic ne répond pas à la question suivante', () => {
  // Le deuxième clic d'un double clic tombe sur la question 2, même tard.
  const a = ouvrir();
  a.choisir('Bleu');
  a.choisir('Oui', { detail: 2, attendre: 1000 });
  assert.equal(a.texte('.rang'), 'Question 2 sur 3');
  // Un clic simple aussitôt après le rendu non plus.
  const b = ouvrir();
  b.choisir('Bleu');
  b.choisir('Oui', { attendre: 100 });
  assert.equal(b.texte('.rang'), 'Question 2 sur 3');
  // Le clavier (detail 0), un instant après le rendu : il répond.
  b.choisir('Oui', { detail: 0, attendre: 300 });
  assert.equal(b.texte('.rang'), 'Question 3 sur 3');
});

test('au chargement, un clic immédiat répond : la garde ne vaut qu’après un clic', () => {
  const { choisir, texte } = ouvrir();
  choisir('Bleu', { attendre: 0 });
  assert.equal(texte('.rang'), 'Question 2 sur 3');
});

test('le contenu reste du texte : rien ne s’exécute, rien ne s’interprète', () => {
  const { choisir, texte, $, dom } = ouvrir();
  choisir('Bleu');
  assert.equal(texte('.question'), '</script><script>window.pirate = 1</script> & <b>gras</b> ?');
  assert.equal($('.question b'), null);
  assert.equal(dom.window.pirate, undefined);
});

test('le logo : au-dessus du titre, sans référent, son texte de remplacement', async () => {
  const { contenuTest } = await import('./aides.js');
  const contenu = contenuTest();
  contenu.apparence.logo = 'https://exemple.test/logo.png';
  contenu.apparence.logoAlt = 'Le logo';
  const { $ } = ouvrir(contenu);
  const image = $('.logo');
  assert.equal(image.getAttribute('src'), 'https://exemple.test/logo.png');
  assert.equal(image.getAttribute('referrerpolicy'), 'no-referrer');
  assert.equal(image.alt, 'Le logo');
  assert.equal(image.nextElementSibling, $('.titre'));
});

test('sans logo, aucune image', () => {
  assert.equal(ouvrir().$('img'), null);
});

test('sans script, le texte d’attente reste à sa place', async () => {
  const { JSDOM } = await import('jsdom');
  const { construirePage, construireBloc } = await import('../src/bloc.js');
  const { contenuTest } = await import('./aides.js');
  const contenu = contenuTest();
  const dom = new JSDOM(construirePage(contenu, construireBloc(contenu)));
  const hote = dom.window.document.querySelector('.questionnaire-hote');
  assert.equal(hote.shadowRoot, null);
  assert.equal(hote.textContent, 'Le questionnaire s’affiche ici, sur la page publiée.');
});
