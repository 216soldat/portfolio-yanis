import '@fontsource-variable/geist/wght.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import './style.css';
import { initScene } from './scene.js';
import { initGuide } from './guide.js';
import { initContact } from './contact.js';
import { initFilm } from './film.js';
import * as jeux from './jeux.js';
import { initMouvement } from './mouvement.js';
import { initMusique } from './musique.js';

// défilement doux vers une position, pour les flèches seulement ; la molette et le doigt restent natifs
let course = 0;
function allerA(y, duree = 1200) {
  const de = scrollY;
  const t0 = performance.now();
  const id = ++course;
  const pas = (t) => {
    if (id !== course) return;
    const x = Math.min(1, (t - t0) / duree);
    scrollTo(0, de + (y - de) * (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2));
    if (x < 1) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}
for (const g of ['wheel', 'touchstart']) addEventListener(g, () => { course++; }, { passive: true });

initGuide(document.querySelector('.guide'));
initMouvement();
initFilm(document.querySelector('.film'), allerA);
initContact(document.querySelector('.ecrire'));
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
const scene = initScene(section);
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, button, a, canvas, video, .piste') || e.ctrlKey || e.metaKey || e.altKey || !scene.dedans()) return;
  const sens = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (!sens) return;
  e.preventDefault();
  const i = scene.index() + sens;
  allerA(i >= scene.N ? scene.fin() : scene.arret(i), i >= scene.N ? 900 : 500);
});
