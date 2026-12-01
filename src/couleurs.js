/**
 * Les couleurs, calculées à la construction : les mélanges posés en CSS sont
 * ceux dont le contraste a été vérifié, et le texte d'un bouton plein se
 * choisit noir ou blanc selon sa couleur.
 */

function canaux(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function hexa(rvb) {
  return `#${rvb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

/** `part` de la couleur `dessus`, le reste de `dessous`, en sRGB comme `color-mix`. */
export function melanger(dessus, dessous, part) {
  const a = canaux(dessus);
  const b = canaux(dessous);
  return hexa(a.map((c, i) => c * part + b[i] * (1 - part)));
}

/** Luminance relative, au sens des WCAG 2. */
function luminance(hex) {
  const [r, v, b] = canaux(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

/** Le rapport de contraste WCAG entre deux couleurs, de 1 à 21. */
export function contraste(a, b) {
  const [claire, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (claire + 0.05) / (sombre + 0.05);
}

/**
 * Noir ou blanc, celui qui se lit le mieux sur `fond` : au moins 4,58 pour
 * toute couleur. Un noir adouci (#111) descendrait à 4,35 : noir pur.
 */
export function texteSur(fond) {
  return contraste('#ffffff', fond) >= contraste('#000000', fond) ? '#ffffff' : '#000000';
}
