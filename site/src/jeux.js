// Une interaction par page. Tout marche aussi au clavier et au simple toucher.
import { bip, tic } from './son.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Rend un bouton déplaçable. `lacher(x, y)` renvoie true si l'objet est arrivé à destination.
function deplacer(el, { bouge, lacher, clic }) {
  let dep = null;
  let long = 0;
  const poser = (x, y) => { el.style.translate = `${x}px ${y}px`; };
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled) return;
    dep = { x: e.clientX, y: e.clientY };
    long = 0;
    el.setPointerCapture(e.pointerId);
    el.classList.add('tenu');
  });
  el.addEventListener('pointermove', (e) => {
    if (!dep) return;
    const dx = e.clientX - dep.x;
    const dy = e.clientY - dep.y;
    long = Math.max(long, Math.hypot(dx, dy));
    poser(dx, dy);
    if (bouge?.(e.clientX, e.clientY)) fin(true);
  });
  const fin = (ok) => {
    if (!dep) return;
    dep = null;
    el.classList.remove('tenu');
    if (!ok) poser(0, 0);
  };
  el.addEventListener('pointerup', (e) => { if (dep) fin(lacher?.(e.clientX, e.clientY)); });
  el.addEventListener('pointercancel', () => fin(false));
  // un clic simple (ou Entrée) fait la même chose que le geste
  el.addEventListener('click', () => { if (long < 8 && !el.disabled) clic(); long = 0; });
  return poser;
}

const dans = (el, x, y, marge = 0) => {
  const r = el.getBoundingClientRect();
  return x > r.left - marge && x < r.right + marge && y > r.top - marge && y < r.bottom + marge;
};

export function caisse(el) {
  const rayon = $('.rayon', el);
  const liste = $('.scannes', el);
  const etat = $('.caisse-etat', el);
  const articles = $$('.article', el);
  const paiement = $('.paiement');
  let n = 0;
  const scanner = (a) => {
    if (a.disabled) return;
    a.disabled = true;
    n++;
    bip(1);
    navigator.userActivation?.hasBeenActive && navigator.vibrate?.(20);
    rayon.classList.remove('flash');
    void rayon.offsetWidth;
    rayon.classList.add('flash');
    const li = document.createElement('li');
    li.textContent = a.textContent;
    liste.append(li);
    etat.textContent = n === articles.length ? el.dataset.fin : '';
    if (n === articles.length) {
      el.classList.add('fini');
      setTimeout(() => paiement?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 900);
    }
  };
  articles.forEach((a) => deplacer(a, {
    bouge: (x, y) => { if (dans(rayon, x, y)) { scanner(a); return true; } return false; },
    clic: () => scanner(a),
  }));
}

export function paiement(el) {
  const carte = $('.carte', el);
  const zone = $('.terminal', el);
  const recu = $('.recu', el);
  let api = null;
  let occupe = false;
  // la 3D se prépare dès que la page est calme, ou plus tôt si on arrive déjà dessus
  let lance = false;
  const charger = async () => {
    if (lance) return;
    lance = true;
    vu.disconnect();
    const module = () => import('./terminal.js');
    const m = await module().catch(() => new Promise((ok) => setTimeout(ok, 1200)).then(module)).catch(() => null);
    api = await m?.initTerminal(zone, () => payer()) || null;
  };
  const vu = new IntersectionObserver((l) => { if (l.at(-1).isIntersecting) charger(); }, { rootMargin: '500px' });
  vu.observe(zone);
  setTimeout(() => (window.requestIdleCallback || setTimeout)(charger, { timeout: 2500 }), 2500);

  let poser;
  function payer() {
    if (occupe) return;
    occupe = true;
    const a = carte.getBoundingClientRect();
    const b = zone.getBoundingClientRect();
    const [x0, y0] = (carte.style.translate || '0px 0px').split(' ').map(parseFloat);
    carte.classList.add('vole');
    poser((x0 || 0) + b.left + b.width / 2 - a.left - a.width / 2, (y0 || 0) + b.top + b.height * 0.42 - a.top - a.height / 2);
    setTimeout(() => {
      api?.payer();
      if (!api) bip(2);
      el.classList.add('paye');
      if (recu) {
        recu.hidden = false;
        requestAnimationFrame(() => requestAnimationFrame(() => recu.classList.add('imprime')));
        setTimeout(() => recu.scrollIntoView({ behavior: 'smooth', block: 'center' }), 900);
      }
    }, 420);
    setTimeout(() => { poser(0, 0); }, 1500);
    setTimeout(() => { carte.classList.remove('vole'); el.classList.remove('paye'); occupe = false; }, 2900);
  }
  poser = deplacer(carte, {
    lacher: (x, y) => { if (dans(zone, x, y, -30)) { payer(); return true; } return false; },
    clic: payer,
  });
}

// 30 blocs de verre empilés en perspective isométrique, un par jour
export function jours(el) {
  const canvas = $('canvas', el);
  const c = canvas.getContext('2d');
  const curseur = $('input', el);
  const nombre = $('.jour-nombre', el);
  const etapes = $$('.etapes li', el);
  const hauteurs = [[2, 4, 3], [3, 7, 4], [1, 4, 2]];
  const blocs = [];
  hauteurs.forEach((l, x) => l.forEach((h, y) => { for (let z = 0; z < h; z++) blocs.push({ x, y, z, p: 0 }); }));
  // ordre de construction : étage par étage, du cœur vers les bords
  [...blocs].sort((a, b) => a.z - b.z || Math.hypot(a.x - 1, a.y - 1) - Math.hypot(b.x - 1, b.y - 1)).forEach((b, i) => { b.jour = i + 1; });
  blocs.sort((a, b) => a.x + a.y + a.z - (b.x + b.y + b.z) || a.z - b.z);

  let W = 0;
  let H = 0;
  let visible = false;
  let auto = true;
  let jour = 1;
  let avant = 0;
  new ResizeObserver(() => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    const e = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * e; canvas.height = H * e;
    c.setTransform(e, 0, 0, e, 0, 0);
  }).observe(canvas);

  const afficher = (d) => {
    d = Math.round(d);
    nombre.textContent = d;
    curseur.value = d;
    curseur.style.setProperty('--v', (d - 1) / 29);
    const i = Math.min(4, Math.floor(((d - 1) / 29) * 4 + 0.001));
    etapes.forEach((l, k) => l.classList.toggle('on', k <= i));
  };
  let entendu = 1;
  curseur.addEventListener('input', () => {
    auto = false;
    jour = +curseur.value;
    if (jour !== entendu) { tic(jour); entendu = jour; }
    afficher(jour);
  });

  function face(pts, col, trait) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = col;
    c.fill();
    c.strokeStyle = trait;
    c.stroke();
  }
  function image(t) {
    requestAnimationFrame(image);
    const dt = Math.min(0.05, (t - avant) / 1000);
    avant = t;
    if (!visible || !W) return;
    if (auto) { jour = Math.min(30, jour + dt * 9); afficher(jour); if (jour >= 30) auto = false; }
    c.clearRect(0, 0, W, H);
    c.lineWidth = 1;
    c.lineJoin = 'round';
    const u = Math.min(W / 6.2, H / 9.6);
    const ox = W / 2;
    const oy = H - u * 3.3;
    for (const b of blocs) {
      b.p += ((b.jour <= Math.round(jour) ? 1 : 0) - b.p) * (1 - Math.exp(-dt * 9));
      if (b.p < 0.01) continue;
      const g = 0.93;
      const px = ox + (b.x - b.y) * u;
      const py = oy + (b.x + b.y) * u * 0.5 - b.z * u * 0.88 - (1 - b.p) * u * 2.4 + Math.sin(t / 900 + b.x + b.y) * 1.5;
      const w = u * g;
      const h = w * 0.5;
      const z = u * 0.82;
      c.globalAlpha = b.p;
      face([[px - w, py], [px, py + h], [px, py + h + z], [px - w, py + z]], 'rgba(255,255,255,.17)', 'rgba(255,255,255,.4)');
      face([[px, py + h], [px + w, py], [px + w, py + z], [px, py + h + z]], 'rgba(90,20,0,.24)', 'rgba(255,255,255,.28)');
      const lum = c.createLinearGradient(px - w, py, px + w, py);
      lum.addColorStop(0, 'rgba(255,255,255,.75)');
      lum.addColorStop(1, 'rgba(255,255,255,.3)');
      face([[px, py - h], [px + w, py], [px, py + h], [px - w, py]], lum, 'rgba(255,255,255,.85)');
    }
    c.globalAlpha = 1;
  }
  new IntersectionObserver((l) => { visible = l.at(-1).isIntersecting; }, { threshold: 0.35 }).observe(canvas);
  afficher(1);
  requestAnimationFrame(image);
}

export function signature(el) {
  const canvas = $('canvas', el);
  const c = canvas.getContext('2d');
  const etat = $('.signature-etat', el);
  let pts = null;
  let trace = 0;
  let larg = 5;
  const tailler = () => {
    const e = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width === Math.round(canvas.clientWidth * e)) return;
    canvas.width = Math.round(canvas.clientWidth * e);
    canvas.height = Math.round(canvas.clientHeight * e);
    c.setTransform(e, 0, 0, e, 0, 0);
    c.lineCap = 'round';
    c.strokeStyle = '#fff';
    trace = 0;
  };
  new ResizeObserver(tailler).observe(canvas);
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const effacer = () => {
    c.clearRect(0, 0, canvas.width, canvas.height);
    trace = 0;
    el.classList.remove('signe', 'entame');
    etat.textContent = '';
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (el.classList.contains('signe')) effacer();
    canvas.setPointerCapture(e.pointerId);
    pts = [pos(e)];
    el.classList.add('entame');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pts) return;
    for (const ev of e.getCoalescedEvents?.() || [e]) {
      const p = pos(ev);
      const a = pts.at(-1);
      const d = Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (d < 1.5) continue;
      trace += d;
      larg += (Math.max(2.2, 8 - d * 0.35) - larg) * 0.3; // rapide = fin, lent = épais
      pts.push(p);
      if (pts.length < 3) continue;
      const [x, y, z] = pts.slice(-3);
      c.lineWidth = larg;
      c.beginPath();
      c.moveTo((x[0] + y[0]) / 2, (x[1] + y[1]) / 2);
      c.quadraticCurveTo(y[0], y[1], (y[0] + z[0]) / 2, (y[1] + z[1]) / 2);
      c.stroke();
    }
  });
  const lever = () => { pts = null; };
  canvas.addEventListener('pointerup', lever);
  canvas.addEventListener('pointercancel', lever);
  $('.effacer', el).addEventListener('click', effacer);
  $('.valider', el).addEventListener('click', () => {
    if (trace < 60) { etat.textContent = el.dataset.vide; return; }
    el.classList.add('signe');
    etat.textContent = el.dataset.ok;
    bip(2);
    navigator.userActivation?.hasBeenActive && navigator.vibrate?.(40);
  });
}

export function galerie(el) {
  const piste = $('.piste', el);
  const cadres = $$('figure', piste);
  const centre = () => piste.scrollLeft + piste.clientWidth / 2;
  const actif = () => cadres.reduce((m, f, i) => (Math.abs(f.offsetLeft + f.offsetWidth / 2 - centre()) < Math.abs(cadres[m].offsetLeft + cadres[m].offsetWidth / 2 - centre()) ? i : m), 0);
  const aller = (i) => {
    const f = cadres[Math.min(cadres.length - 1, Math.max(0, i))];
    piste.scrollTo({ left: f.offsetLeft + f.offsetWidth / 2 - piste.clientWidth / 2, behavior: 'smooth' });
  };
  const maj = () => {
    const k = actif();
    cadres.forEach((f, i) => {
      const d = (f.offsetLeft + f.offsetWidth / 2 - centre()) / piste.clientWidth;
      f.style.setProperty('--d', Math.max(-1, Math.min(1, d)).toFixed(3));
      f.classList.toggle('on', i === k);
    });
    $('.avant', el).disabled = k === 0;
    $('.apres', el).disabled = k === cadres.length - 1;
  };
  piste.addEventListener('scroll', () => requestAnimationFrame(maj), { passive: true });
  new ResizeObserver(maj).observe(piste);
  $('.avant', el).addEventListener('click', () => aller(actif() - 1));
  $('.apres', el).addEventListener('click', () => aller(actif() + 1));
  cadres.forEach((f, i) => f.addEventListener('click', () => aller(i)));
}
