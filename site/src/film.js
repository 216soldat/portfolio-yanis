// Le film se lance sans son quand on arrive dessus, et s'arrête quand on s'en va.
// « Avec le son » le reprend au début, et met la musique du site en pause.
import { leger } from './cadence.js';
import { suspendre } from './musique.js';

export function initFilm(el, allerA) {
  if (!el) return;
  const video = el.querySelector('video');
  const son = el.querySelector('.film-son');
  let pret = false;
  let fini = false;
  let enRoute = false; // la page descend vers le film : on ne le coupe pas en chemin
  const charger = () => {
    if (pret) return;
    pret = true;
    const haut = el.querySelector('.film-cadre').offsetHeight > el.querySelector('.film-cadre').offsetWidth;
    if (haut) video.poster = video.dataset.afficheHaut;
    video.src = haut ? video.dataset.haut : leger() ? video.dataset.leger : video.dataset.large;
  };
  const jouer = () => { charger(); return video.play().catch(() => { video.controls = true; }); };
  new IntersectionObserver((l) => { if (l.at(-1).isIntersecting) charger(); }, { rootMargin: '700px' }).observe(video);
  new IntersectionObserver((l) => {
    const dessus = l.at(-1).intersectionRatio > 0.55;
    document.documentElement.classList.toggle('au-film', dessus);
    if (dessus) { enRoute = false; if (!fini) jouer(); } else if (!enRoute && !video.paused && !document.fullscreenElement) video.pause();
  }, { threshold: [0, 0.55, 0.6] }).observe(video);
  function avecSon() {
    charger();
    fini = false;
    video.muted = false;
    video.volume = 0.6;
    video.currentTime = 0;
    video.controls = true;
    son.hidden = true;
    jouer();
  }
  son.addEventListener('click', avecSon);
  document.querySelector('.voir-film')?.addEventListener('click', (e) => {
    e.preventDefault();
    enRoute = true;
    avecSon();
    const r = video.getBoundingClientRect();
    allerA(scrollY + r.top - (innerHeight - r.height) / 2, 1400);
  });
  const regler = () => suspendre(!video.paused && !video.muted);
  for (const n of ['play', 'pause', 'volumechange', 'ended']) video.addEventListener(n, regler);
  video.addEventListener('ended', () => { fini = true; if (!video.controls) son.hidden = false; });
}
