// Petits sons, seulement après un geste du visiteur.
let ac = null;
function note(freq, quand, duree, force) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  const t = ac.currentTime + quand;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(force, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + duree + 0.02);
}
const jouer = (f) => {
  try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); f(); } catch { /* sans son */ }
};
// n = 1 : article scanné ; n = 2 : paiement accepté
export const bip = (n) => jouer(() => { for (let i = 0; i < n; i++) note(i ? 2100 : 1650, i * 0.16, 0.12, 0.09); });
export const tic = (n) => jouer(() => note(260 + n * 22, 0, 0.07, 0.05));
