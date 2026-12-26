// Le formulaire part sans quitter la page. Sans ce script, il s'envoie quand même, à l'ancienne.
export function initContact(el) {
  if (!el) return;
  const forme = el.querySelector('form');
  const etat = el.querySelector('.ecrire-etat');
  const bouton = forme.querySelector('[type=submit]');
  const dire = (nom) => {
    etat.textContent = forme.dataset[nom] || forme.dataset.erreur;
    etat.className = `ecrire-etat ${nom}`;
    if (nom === 'envoye') { forme.reset(); forme.classList.add('parti'); etat.focus?.({ preventScroll: true }); }
  };
  const p = new URLSearchParams(location.search).get('message');
  if (p) { dire(p); history.replaceState(null, '', `${location.pathname}#ecrire`); }

  // une question posée au robot arrive déjà écrite
  const reprendre = () => {
    try {
      const q = sessionStorage.getItem('question');
      sessionStorage.removeItem('question');
      if (q && !forme.message.value) forme.message.value = q;
    } catch { /* navigation privée */ }
  };
  reprendre();
  addEventListener('hashchange', reprendre);

  forme.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (bouton.disabled) return;
    bouton.disabled = true;
    dire('envoi');
    try {
      const r = await fetch(forme.action, { method: 'POST', body: new FormData(forme), headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      dire((await r.json()).etat);
    } catch { dire('erreur'); }
    bouton.disabled = false;
  });

  // le robot s'efface devant le formulaire, sauf si on est en train de lui parler
  new IntersectionObserver((l) => {
    document.documentElement.classList.toggle('au-formulaire', l.at(-1).isIntersecting);
  }, { rootMargin: '-45% 0px -15% 0px' }).observe(forme);

  const copier = el.querySelector('.copier');
  copier.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copier.dataset.adresse); } catch { return; }
    const avant = copier.textContent;
    copier.textContent = copier.dataset.fait;
    setTimeout(() => { copier.textContent = avant; }, 1800);
  });
}
