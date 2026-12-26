import '@fontsource-variable/geist/wght.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import './style.css';
import Lenis from 'lenis';
import { initScene } from './scene.js';
import { initVerre } from './verre.js';
import * as jeux from './jeux.js';
import { initMusique } from './musique.js';

const lenis = new Lenis({ lerp: 0.14, smoothWheel: true });
const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
requestAnimationFrame(raf);

initVerre();
initMusique(document.querySelector('.son'));
for (const nom of ['caisse', 'paiement', 'jours', 'signature', 'galerie']) {
  document.querySelectorAll(`.${nom}`).forEach((el) => jeux[nom](el));
}

// la page courante reste visible dans la barre sur téléphone
const nav = document.querySelector('.sommaire');
const ici = nav?.querySelector('[aria-current]');
if (ici) nav.scrollLeft = ici.offsetLeft - (nav.clientWidth - ici.offsetWidth) / 2;

localStorage.setItem('langue', document.documentElement.lang);
document.querySelector('.langue')?.addEventListener('click', (e) => {
  localStorage.setItem('langue', e.currentTarget.getAttribute('hreflang'));
});

// les flèches passent les diapos, comme dans une vraie présentation
const section = document.querySelector('.keynote');
initScene(section).then((scene) => {
  if (!scene) return;
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, button, a, canvas, .piste') || e.ctrlKey || e.metaKey || e.altKey || !scene.dansKeynote()) return;
    const sens = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!sens) return;
    e.preventDefault();
    const i = scene.courante() + sens;
    lenis.scrollTo(i >= scene.N ? scene.fin() : scene.arret(Math.max(0, i)), { duration: 1.5 });
  });
});
