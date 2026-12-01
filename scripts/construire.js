import fs from 'node:fs';
import path from 'node:path';
import { A_ECRIRE, chargerContenu, compterAEcrire, ErreurContenu } from '../src/contenu.js';
import { construireBloc, construirePage } from '../src/bloc.js';

/**
 * npm run construire -- [contenu.yaml] [--brouillon]
 *
 * Écrit dist/bloc.html, à coller dans le bloc de code de la page, et
 * dist/apercu.html, la page autonome. Tant qu'il reste un emplacement
 * à écrire, seul --brouillon construit : un bloc collé publierait l'emplacement.
 */

const args = process.argv.slice(2);
const brouillon = args.includes('--brouillon');
const fichier = args.find((a) => !a.startsWith('--')) ?? 'contenu/questionnaire.yaml';

let contenu;
try {
  contenu = chargerContenu(fichier);
} catch (erreur) {
  if (!(erreur instanceof ErreurContenu)) throw erreur;
  console.error(erreur.message);
  process.exit(1);
}

const restants = compterAEcrire(fs.readFileSync(fichier, 'utf8'));
if (restants && !brouillon) {
  console.error(`${fichier} : ${restants} emplacement${restants > 1 ? 's' : ''} ${A_ECRIRE} à remplir. Pour un aperçu malgré tout : --brouillon.`);
  process.exit(1);
}

const bloc = construireBloc(contenu);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(path.join('dist', 'bloc.html'), bloc);
fs.writeFileSync(path.join('dist', 'apercu.html'), construirePage(contenu, bloc));

const ko = (texte) => `${(Buffer.byteLength(texte) / 1024).toFixed(1)} Ko`;
console.log(`${contenu.questions.length} question${contenu.questions.length > 1 ? 's' : ''}.`);
console.log(`dist/bloc.html    ${ko(bloc)} — à coller dans le bloc de code de la page`);
console.log('dist/apercu.html  — la page autonome, à ouvrir dans un navigateur');
if (restants) console.log(`Brouillon : ${restants} emplacement${restants > 1 ? 's' : ''} ${A_ECRIRE} encore à remplir. Ne pas coller ce bloc.`);
