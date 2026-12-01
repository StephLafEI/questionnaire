/*
 * Le moteur du questionnaire, exécuté dans le navigateur. Une question à la
 * fois ; la réaction à la réponse arrive en bandeau étiqueté au-dessus de la
 * question suivante, pour ne pas se lire comme elle. Rien ne quitte la page :
 * ni cookie, ni stockage, et aucune requête hors le logo, s'il y en a un,
 * chargé sans référent. Recharger, c'est recommencer.
 *
 * Écrit sans chevron ni esperluette : collé dans le bloc de code d'une page
 * Odoo, le script est rangé dans une vue XML, où ces caractères s'échappent.
 * Odoo 19 les rend intacts à l'affichage (mesuré) ; s'en passer ôte la
 * question pour toute autre version et tout autre chemin qui lirait la vue.
 * Donc ni fonction fléchée, ni comparaison par chevron, ni « et » logique.
 * Un test lit le bloc construit et refuse le moindre.
 *
 * Le rendu vit dans une racine fantôme : la feuille du site ne déteint pas
 * sur le questionnaire, ni la sienne sur le site.
 */
function questionnaire(hote, contenu, style) {
  'use strict';
  if (!hote) return;
  if (hote.shadowRoot) return;
  // Un navigateur trop ancien garde le texte d'attente, rien de cassé.
  if (typeof hote.attachShadow !== 'function') return;

  var racine = hote.attachShadow({ mode: 'open' });
  var feuille = document.createElement('style');
  feuille.textContent = style;
  racine.appendChild(feuille);
  var cadre = document.createElement('div');
  cadre.className = 'questionnaire';
  racine.appendChild(cadre);

  var total = contenu.questions.length;
  var etat = { rang: 0, score: 0, avis: null };
  // Un double clic ne répond pas à la question suivante, posée sous le
  // pointeur à l'instant où la première réponse est prise.
  var DELAI = 350;
  var pretA = 0;

  function element(nom, classe, texte) {
    var e = document.createElement(nom);
    if (classe) e.className = classe;
    if (typeof texte === 'string') e.textContent = texte;
    return e;
  }

  // Des paragraphes séparés d'une ligne vide ; les retours simples restent.
  function paragraphes(parent, texte, classe) {
    if (!texte) return;
    String(texte).split(/\n\s*\n/).forEach(function (morceau) {
      parent.appendChild(element('p', classe, morceau.trim()));
    });
  }

  function remplacer(modele, valeurs) {
    return Object.keys(valeurs).reduce(function (texte, cle) {
      return texte.split('{' + cle + '}').join(String(valeurs[cle]));
    }, modele);
  }

  // La première ligne qui vaut jusqu'à ce score compris.
  function ligneDuScore(score) {
    var trouvee = contenu.lignes.find(function (ligne) {
      return Math.max(score, ligne.jusqua) === ligne.jusqua;
    });
    return trouvee ? trouvee.texte : '';
  }

  function bandeau() {
    if (!etat.avis) return null;
    var b = element('div', 'bandeau ' + (etat.avis.juste ? 'bandeau-juste' : 'bandeau-faux'));
    b.setAttribute('role', 'status');
    b.tabIndex = -1;
    b.appendChild(element('p', 'bandeau-etiquette', contenu.textes.reponse_precedente));
    paragraphes(b, etat.avis.texte, 'bandeau-texte');
    return b;
  }

  function logo(parent) {
    if (!contenu.apparence.logo) return;
    var image = element('img', 'logo');
    // Son hôte apprend l'adresse du visiteur, pas la page qu'il lit.
    image.setAttribute('referrerpolicy', 'no-referrer');
    image.src = contenu.apparence.logo;
    image.alt = contenu.apparence.logoAlt;
    parent.appendChild(image);
  }

  function titre(parent) {
    var h = element('h2', 'titre', contenu.titre);
    h.tabIndex = -1;
    parent.appendChild(h);
    return h;
  }

  function repondre(rangChoix, evenement) {
    // Le deuxième clic d'un double clic, ou un clic trop tôt après le rendu.
    if (Math.max(evenement.detail, 1) !== 1) return;
    if (Math.max(Date.now(), pretA) === pretA) return;
    var q = contenu.questions[etat.rang];
    var juste = rangChoix === q.bonne;
    if (juste) etat.score += 1;
    // Juste ou non, jamais un échec : la réaction, et la suite.
    etat.avis = { juste: juste, texte: juste ? q.juste : q.faux };
    etat.rang += 1;
    rendre(true);
  }

  function pageQuestion() {
    var q = contenu.questions[etat.rang];
    var h = titre(cadre);
    if (etat.rang === 0) paragraphes(cadre, contenu.introduction, 'texte introduction');
    var carte = element('section', 'carte');
    carte.setAttribute('aria-labelledby', 'question-texte');
    carte.appendChild(element('p', 'rang', remplacer(contenu.textes.question, { rang: etat.rang + 1, total: total })));
    var enonce = element('div', 'question');
    enonce.id = 'question-texte';
    paragraphes(enonce, q.question, 'texte');
    carte.appendChild(enonce);
    var choix = element('div', 'choix');
    choix.setAttribute('role', 'group');
    choix.setAttribute('aria-labelledby', 'question-texte');
    q.choix.forEach(function (option, i) {
      var bouton = element('button', 'choix-bouton', option);
      bouton.type = 'button';
      bouton.addEventListener('click', function (evenement) {
        repondre(i, evenement);
      });
      choix.appendChild(bouton);
    });
    carte.appendChild(choix);
    cadre.appendChild(carte);
    return h;
  }

  function pageResultat() {
    cadre.appendChild(element('p', 'pastille', contenu.textes.resultat));
    var h = titre(cadre);
    cadre.appendChild(element('p', 'verdict', remplacer(contenu.verdict, { score: etat.score, total: total })));
    cadre.appendChild(element('p', 'ligne', ligneDuScore(etat.score)));
    if (contenu.mot) {
      var mot = element('div', 'mot');
      paragraphes(mot, contenu.mot, 'texte');
      cadre.appendChild(mot);
    }
    var encore = element('button', 'recommencer', contenu.textes.recommencer);
    encore.type = 'button';
    encore.addEventListener('click', function () {
      etat = { rang: 0, score: 0, avis: null };
      rendre(true);
    });
    cadre.appendChild(encore);
    return h;
  }

  // `suite` : après un clic, le focus suit, sur la réaction d'abord ; au
  // chargement, la page n'est ni défilée ni le focus volé.
  function rendre(suite) {
    cadre.replaceChildren();
    var b = bandeau();
    if (b) cadre.appendChild(b);
    logo(cadre);
    var h = etat.rang === total ? pageResultat() : pageQuestion();
    // La garde ne vaut qu'après un clic : au chargement, rien n'est sous le pointeur.
    pretA = suite ? Date.now() + DELAI : 0;
    if (suite) (b || h).focus();
  }

  rendre(false);
}
