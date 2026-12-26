// Verre liquide pour les éléments de la page (.verre).
// Chrome et Edge : le bord dévie vraiment ce qui passe derrière (carte de déplacement SVG).
// Safari et Firefox : le flou et les reflets du CSS prennent le relais.

const NS = 'http://www.w3.org/2000/svg';
let defs = null;
let id = 0;

function carte(w, h, rayon, bord) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const im = ctx.createImageData(w, h);
  const r = Math.min(rayon, w / 2, h / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const qx = Math.abs(x + 0.5 - w / 2) - (w / 2 - r);
      const qy = Math.abs(y + 0.5 - h / 2) - (h / 2 - r);
      const mx = Math.max(qx, 0);
      const my = Math.max(qy, 0);
      const d = Math.min(Math.max(qx, qy), 0) + Math.hypot(mx, my) - r;
      let nx = qx > 0 && qy > 0 ? mx : qx > qy ? 1 : 0;
      let ny = qx > 0 && qy > 0 ? my : qx > qy ? 0 : 1;
      const n = Math.hypot(nx, ny) || 1;
      nx = (nx / n) * Math.sign(x + 0.5 - w / 2);
      ny = (ny / n) * Math.sign(y + 0.5 - h / 2);
      const t = Math.min(1, Math.max(0, -d / bord));
      const f = (1 - t) ** 2.4;
      const i = (y * w + x) * 4;
      im.data[i] = 128 - nx * f * 127;
      im.data[i + 1] = 128 - ny * f * 127;
      im.data[i + 2] = 128;
      im.data[i + 3] = 255;
    }
  }
  ctx.putImageData(im, 0, 0);
  return c.toDataURL();
}

function filtrer(el) {
  const w = Math.round(el.offsetWidth);
  const h = Math.round(el.offsetHeight);
  if (!w || !h || w * h > 900000 || el.dataset.taille === `${w}x${h}`) return;
  el.dataset.taille = `${w}x${h}`;
  const rayon = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  const bord = Math.min(34, h * 0.42);
  el.dataset.verre ||= `verre-${++id}`;
  document.getElementById(el.dataset.verre)?.remove();
  const f = document.createElementNS(NS, 'filter');
  f.id = el.dataset.verre;
  for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) f.setAttribute(k, v);
  f.innerHTML = `<feImage href="${carte(Math.ceil(w / 2), Math.ceil(h / 2), rayon / 2, bord / 2)}" x="0" y="0" width="${w}" height="${h}" result="c"/>
    <feGaussianBlur in="SourceGraphic" stdDeviation="${el.dataset.flou || 2.5}" result="b"/>
    <feDisplacementMap in="b" in2="c" scale="${Math.min(90, bord * 2.6)}" xChannelSelector="R" yChannelSelector="G"/>`;
  defs.append(f);
  el.style.backdropFilter = `url(#${f.id}) saturate(1.45)`;
}

export function initVerre() {
  if (!window.chrome || !('chrome' in window) || /firefox/i.test(navigator.userAgent)) return;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', 0);
  svg.setAttribute('height', 0);
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  defs = document.createElementNS(NS, 'defs');
  svg.append(defs);
  document.body.append(svg);
  const attente = new Map();
  const ro = new ResizeObserver((es) => {
    for (const { target } of es) {
      clearTimeout(attente.get(target));
      attente.set(target, setTimeout(filtrer, 120, target));
    }
  });
  document.querySelectorAll('.verre').forEach((el) => ro.observe(el));
}
