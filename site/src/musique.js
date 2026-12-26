// La musique du site : elle arrive tout doucement au premier défilement et continue d'une page à
// l'autre. Le bouton la coupe, et ce choix est respecté sur toutes les pages.
// Le morceau est composé par scripts/musique/composer.py (piano) : 76 battements par minute, 16 mesures.
const MARGE = 0.2;                    // le fichier déborde un peu de chaque côté de la boucle
const BATTEMENT = 60 / 76;
const DUREE = 16 * 4 * BATTEMENT;
const VOLUME = 0.12;

let ac = null;
let gain = null;
let source = null;
let debut = 0;
let actif = false;
let refus = false;
let muet = false;

const position = () => (((ac.currentTime - debut) % DUREE) + DUREE) % DUREE;

// va et vient de 0 à 1 sur deux temps : la tête se balance doucement avec le piano
export function battement() {
  if (!actif || !source || ac.state !== 'running') return 0;
  return (1 - Math.cos((position() / BATTEMENT) * Math.PI)) / 2;
}

async function lancer(depart, montee) {
  ac ??= new (window.AudioContext || window.webkitAudioContext)();
  // selon le navigateur, le son attend un premier clic, une touche ou un doigt posé
  await ac.resume();
  if (!source) {
    const r = await fetch('/musique/piano.mp3');
    if (!r.ok) throw new Error('musique');
    const son = await ac.decodeAudioData(await r.arrayBuffer());
    if (source) return;
    gain = ac.createGain();
    gain.gain.value = 0;
    // un voile sur les aigus : un piano feutré, en fond
    const voile = ac.createBiquadFilter();
    voile.type = 'lowpass';
    voile.frequency.value = 1900;
    voile.Q.value = 0.3;
    gain.connect(voile).connect(ac.destination);
    source = ac.createBufferSource();
    source.buffer = son;
    source.loop = true;
    source.loopStart = MARGE;
    source.loopEnd = MARGE + DUREE;
    source.connect(gain);
    source.start(0, MARGE + depart);
    debut = ac.currentTime - depart;
  }
  gain.gain.cancelScheduledValues(ac.currentTime);
  gain.gain.setTargetAtTime(actif && !muet ? VOLUME : 0, ac.currentTime, montee);
}

export function initMusique(bouton) {
  if (!bouton || !(window.AudioContext || window.webkitAudioContext)) { bouton?.remove(); return; }
  const lire = () => { try { return JSON.parse(sessionStorage.getItem('musique')); } catch { return null; } };
  const garder = () => { try { sessionStorage.setItem('musique', JSON.stringify({ actif, refus, ou: source ? position() : 0 })); } catch { /* navigation privée */ } };
  const regler = (oui, depart, montee = 0.5) => {
    actif = oui;
    if (!oui) bouton.setAttribute('aria-pressed', false);
    if (oui) lancer(depart, montee).then(() => bouton.setAttribute('aria-pressed', actif)).catch(() => { actif = false; bouton.setAttribute('aria-pressed', false); });
    else if (gain) {
      gain.gain.cancelScheduledValues(ac.currentTime);
      gain.gain.setTargetAtTime(0, ac.currentTime, 0.1);
      setTimeout(() => { if (!actif) ac.suspend(); }, 600);
    }
  };
  bouton.addEventListener('click', () => {
    const joue = actif && ac?.state === 'running' && bouton.getAttribute('aria-pressed') === 'true';
    refus = joue;
    if (!joue && actif) ac.resume();
    else regler(!joue, 0);
    garder();
  });

  const avant = lire();
  refus = !!avant?.refus;
  if (avant?.actif) regler(true, avant.ou, 1.2);
  else if (!refus) addEventListener('scroll', () => { if (!actif && !refus) regler(true, 0, 2.8); }, { once: true, passive: true });
  // le navigateur n'accepte le son qu'après un geste : le premier, n'importe où, suffit
  const reveil = (e) => { if (actif && ac?.state !== 'running' && !e.target.closest?.('.son')) ac.resume(); };
  for (const g of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(g, reveil, { passive: true });
  addEventListener('pagehide', garder);
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend();
    else if (actif) ac.resume();
  });
}

// le film a son propre son : la musique du site s'efface pendant ce temps
export function suspendre(oui) {
  muet = oui;
  if (!gain) return;
  gain.gain.cancelScheduledValues(ac.currentTime);
  gain.gain.setTargetAtTime(actif && !muet ? VOLUME : 0, ac.currentTime, muet ? 0.15 : 1.2);
}
