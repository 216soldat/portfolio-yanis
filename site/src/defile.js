// Où en est la présentation. Une diapo change d'un coup, au milieu du chemin ; l'animation fait le reste.
export function lecture(section) {
  const N = section.querySelectorAll('.diapo').length;
  const scene = section.querySelector('.diapos');
  let haut = 0;
  let pas = 1;
  let long = 1;
  const mesurer = () => {
    haut = section.getBoundingClientRect().top + scrollY;
    long = section.offsetHeight;
    pas = Math.max(1, (long - scene.offsetHeight) / (N - 0.4));
  };
  mesurer();
  new ResizeObserver(mesurer).observe(section);
  addEventListener('resize', mesurer);
  return {
    N,
    index: () => Math.min(N - 1, Math.max(0, Math.round((scrollY - haut) / pas))),
    arret: (i) => haut + Math.min(N - 1, Math.max(0, i)) * pas,
    fin: () => haut + long,
    dedans: () => scrollY < haut + long - innerHeight * 0.9,
    visible: () => scrollY < haut + long,
  };
}
