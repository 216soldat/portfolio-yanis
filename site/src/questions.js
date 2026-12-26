// Trouve la réponse à une question écrite librement, sans serveur : rien ne quitte le navigateur.
// en arabe : sans voyelles brèves, hamzas unifiés, et sans l'article ni les petits mots collés au début
const ARABE = /[\u0600-\u06ff]/;
const racine = (m) => (ARABE.test(m) ? m.replace(/^(?:[وفبك]?ال|لل)(?=.{3})/, '') : m);
export const nettoyer = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^a-z0-9\u0621-\u064a]+/g, ' ').trim().split(' ').map(racine).join(' ');

// mots trop courants pour orienter la réponse
const VIDES = new Set(('je tu il elle on nous vous ils le la les un une des du de d l a au aux et ou en y est es sont ai as ont ce cet cette ces c qu que qui quoi quel quelle quels quelles '
  + 'se sa son ses mon ma mes me m t s n ne pas plus dans sur pour par avec comment fait faire peut peux yanis lui bien tres si '
  + 'i you he she it we they the an of to in on at is are was be been do does did has have had his her him my your what which how can could would will and or for with about this that me tell '
  + 'ما ماذا هل هو هي من في علي الي عن مع كيف كم انا انت لي له لنا يانيس هذا هذه ان او و يمكنني عندكم عنده لديه بوشوكه').split(' '));

// une faute de frappe pardonnée à partir de cinq lettres
function proche(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const r = (x, y) => x.slice(i + (x.length >= y.length ? 1 : 0)) === y.slice(i + (y.length >= x.length ? 1 : 0));
  return r(a, b) || (a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

const correspond = (mot, radical) => {
  if (mot === radical) return 1;
  if (radical.length >= (ARABE.test(radical) ? 3 : 4) && mot.startsWith(radical)) return 0.95;
  if (radical.length < 4 && mot === `${radical}s`) return 0.95;
  if (radical.length >= 5 && mot.length >= 5 && (proche(mot, radical) || proche(mot.slice(0, radical.length), radical))) return 0.7;
  return 0;
};

export function chercher(question, entrees) {
  const net = ` ${nettoyer(question)} `;
  const mots = [...new Set(net.trim().split(' '))].filter((m) => m && !VIDES.has(m));
  let mieux = null;
  for (const e of entrees) {
    let score = 0;
    for (const k of e.mots) if (k.includes(' ') && net.includes(` ${k} `)) score += 2.2;
    for (const m of mots) {
      let s = 0;
      for (const k of e.mots) if (!k.includes(' ')) s = Math.max(s, correspond(m, k));
      score += s;
    }
    // la question proposée elle-même, recopiée
    if (e.q && nettoyer(e.q) === net.trim()) score += 10;
    // un bonjour ou un merci ne doit pas masquer la vraie question
    if (e.nom === 'bonjour' || e.nom === 'merci') score *= 0.45;
    if (score > 0.4 && (!mieux || score > mieux.score + 1e-6)) mieux = { entree: e, score };
  }
  return mieux;
}
