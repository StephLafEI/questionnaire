import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { lireContenu } from '../src/contenu.js';
import { construireBloc, construirePage } from '../src/bloc.js';

export const SOURCE_TEST = fs.readFileSync(new URL('./questionnaire-test.yaml', import.meta.url), 'utf8');

export function contenuTest(source = SOURCE_TEST) {
  return lireContenu(source, 'questionnaire-test');
}

/** Le script du bloc, entre ses deux balises. */
export function scriptDuBloc(bloc) {
  const debut = bloc.indexOf('<script>') + '<script>'.length;
  return bloc.slice(debut, bloc.lastIndexOf('</script>'));
}

/**
 * La page autonome, scripts exécutés, avec une horloge réglable : le moteur
 * ignore un clic trop tôt après le rendu.
 */
export function ouvrir(contenu = contenuTest()) {
  const horloge = { maintenant: 1_000_000 };
  const dom = new JSDOM(construirePage(contenu, construireBloc(contenu)), {
    runScripts: 'dangerously',
    beforeParse(window) {
      window.Date.now = () => horloge.maintenant;
    },
  });
  const { document } = dom.window;
  const hote = document.querySelector('.questionnaire-hote');
  const racine = hote.shadowRoot;
  const $ = (selecteur) => racine.querySelector(selecteur);
  const $$ = (selecteur) => [...racine.querySelectorAll(selecteur)];
  const texte = (selecteur) => $(selecteur)?.textContent ?? null;
  /** Un clic d'un humain : un instant après le rendu, un seul clic. */
  const cliquer = (bouton, { detail = 1, attendre = 1000 } = {}) => {
    horloge.maintenant += attendre;
    bouton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail }));
  };
  const choisir = (libelle, options) => cliquer($$('.choix-bouton').find((b) => b.textContent === libelle), options);
  return { dom, document, hote, racine, $, $$, texte, cliquer, choisir, horloge };
}
