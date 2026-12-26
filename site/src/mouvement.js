// Les titres se posent mot par mot quand ils entrent à l'écran ; les phrases clés prennent leur couleur.
export function initMouvement() {
  const titres = document.querySelectorAll('.acte h2');
  for (const h of titres) {
    const mots = h.textContent.split(' ');
    h.replaceChildren(...mots.flatMap((m, i) => {
      const cadre = document.createElement('span');
      const mot = document.createElement('span');
      cadre.className = 'mot';
      mot.textContent = m;
      // l'écart entre les mots se resserre : la phrase accélère puis se pose
      mot.style.transitionDelay = `${Math.round(85 * i ** 0.8)}ms`;
      cadre.append(mot);
      return i ? [' ', cadre] : [cadre];
    }));
    h.classList.add('monte');
  }
  const cles = document.querySelectorAll('.raison b');
  cles.forEach((b) => b.classList.add('vague'));
  const vu = new IntersectionObserver((l) => {
    for (const e of l) if (e.isIntersecting) { e.target.classList.add('pose'); vu.unobserve(e.target); }
  }, { rootMargin: '0px 0px -14% 0px' });
  for (const e of [...titres, ...cles]) vu.observe(e);
}
