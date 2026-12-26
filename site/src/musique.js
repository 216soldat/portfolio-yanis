// La musique du site : jamais sans un clic, elle continue d'une page à l'autre.
// Le morceau est composé par scripts/musique/composer.py : 118 battements par minute, 32 mesures.
const MARGE = 0.2;                    // le fichier déborde un peu de chaque côté de la boucle
const BATTEMENT = 60 / 118;
const DUREE = 32 * 4 * BATTEMENT;
const ENTREE = 16 * BATTEMENT;        // on commence quand le rythme arrive
const VOLUME = 0.42;

let ac = null;
let gain = null;
let source = null;
let debut = 0;
let actif = false;

const position = () => (((ac.currentTime - debut) % DUREE) + DUREE) % DUREE;

// 1 pile sur le temps, puis redescend : la tête s'en sert pour marquer le rythme
export function battement() {
  if (!actif || !source || ac.state !== 'running') return 0;
  return Math.exp((-(position() % BATTEMENT) / BATTEMENT) * 4);
}

async function lancer(depart) {
  ac ??= new (window.AudioContext || window.webkitAudioContext)();
  ac.resume();
  if (!source) {
    const r = await fetch('/musique/yanis.mp3');
    if (!r.ok) throw new Error('musique');
    const son = await ac.decodeAudioData(await r.arrayBuffer());
    if (source) return;
    gain = ac.createGain();
    gain.gain.value = 0;
    gain.connect(ac.destination);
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
  gain.gain.setTargetAtTime(actif ? VOLUME : 0, ac.currentTime, 0.18);
}

export function initMusique(bouton) {
  if (!bouton || !(window.AudioContext || window.webkitAudioContext)) { bouton?.remove(); return; }
  const lire = () => { try { return JSON.parse(sessionStorage.getItem('musique')); } catch { return null; } };
  const garder = () => { try { sessionStorage.setItem('musique', JSON.stringify({ actif, ou: source ? position() : ENTREE })); } catch { /* navigation privée */ } };
  const regler = (oui, depart) => {
    actif = oui;
    bouton.setAttribute('aria-pressed', oui);
    if (oui) lancer(depart).catch(() => { actif = false; bouton.setAttribute('aria-pressed', false); });
    else if (gain) {
      gain.gain.cancelScheduledValues(ac.currentTime);
      gain.gain.setTargetAtTime(0, ac.currentTime, 0.1);
      setTimeout(() => { if (!actif) ac.suspend(); }, 600);
    }
  };
  bouton.addEventListener('click', () => { regler(!actif, ENTREE); garder(); });

  const avant = lire();
  if (avant?.actif) {
    regler(true, avant.ou);
    // si le navigateur attend un geste sur la nouvelle page, le premier suffit
    const reveil = (e) => { if (actif && !e.target.closest?.('.son')) ac?.resume(); };
    for (const g of ['pointerup', 'keydown']) addEventListener(g, reveil, { once: true });
  }
  addEventListener('pagehide', garder);
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend();
    else if (actif) ac.resume();
  });
}
