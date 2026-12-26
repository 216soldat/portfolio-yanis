// Une seule horloge pour toutes les animations : elles avancent ensemble, à un rythme régulier
// (60 à 100 images par seconde quel que soit l'écran), et se taisent quand rien ne les regarde.
const taches = new Set();
const racine = globalThis.document?.documentElement;
let avant = 0;
let moyenne = 12;
let compte = 0;
let lourd = 0;
let tourne = false;

try { if (sessionStorage.getItem('leger')) racine.classList.add('leger'); } catch { /* navigation privée */ }
// sans carte graphique, le navigateur dessine tout au processeur : image légère d'emblée
export function jauger(gl) {
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '')) racine.classList.add('leger');
}
export const leger = () => racine.classList.contains('leger');

function image(t) {
  requestAnimationFrame(image);
  const ecart = t - avant;
  avant = t;
  if (document.hidden || ecart > 400) return;
  moyenne += (ecart - moyenne) * 0.04;
  // une machine qui peine garde une image plus légère pour toute la visite
  lourd = t > 3000 && ecart > 24 ? lourd + 1 : Math.max(0, lourd - 0.7);
  if (lourd > 22 && !leger()) {
    racine.classList.add('leger');
    try { sessionStorage.setItem('leger', '1'); } catch { /* idem */ }
  }
  compte++;
  const saut = Math.max(1, Math.floor(17.2 / moyenne));
  if (compte % saut) return;
  for (const o of taches) {
    const dt = t - o.t;
    if (dt < o.pas) continue;
    o.t = t;
    o.f(t, Math.min(0.1, dt / 1000));
  }
}

// f(temps, secondes écoulées) ; pas : durée minimale entre deux images, en millisecondes
export function animer(f, pas = 0) {
  const o = { f, pas, t: performance.now() };
  taches.add(o);
  if (!tourne) { tourne = true; requestAnimationFrame(image); }
  return () => taches.delete(o);
}
