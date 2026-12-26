// Des milliers de petites tuiles qui forment un visage, puis se démontent au
// défilement pour construire l'objet suivant. Elles s'écartent sous la souris.

import { battement } from './musique.js';
import { creerHumeur } from './humeur.js';
import modele from './modeles/tete.bin?url';

const VS = `
attribute vec4 pa, pb;    // x, y, z, taille
attribute vec4 ta, tb;    // couleur, puis rôle : 0 fixe, 1 visage, 2 intérieur de la bouche
attribute vec4 na, nb;    // orientation de la surface
attribute vec4 h;         // hasard
float r;
uniform vec2 centre, souris, regard;
uniform vec3 tour;
uniform vec4 mine;        // sourire, bouche ouverte, paupière gauche, paupière droite
uniform float sourcils;
uniform float f, T, asp, ech, H, entree, actif, visage;
varying vec3 c;
varying float ang, lib;
vec3 pivote(vec3 v) {
  float cy = cos(tour.x), sy = sin(tour.x), cx = cos(tour.y), sx = sin(tour.y);
  v = vec3(v.x * cy + v.z * sy, v.y, v.z * cy - v.x * sy);
  v = vec3(v.x, v.y * cx - v.z * sx, v.z * cx + v.y * sx);
  float cz = cos(tour.z), sz = sin(tour.z);
  return vec3(v.x * cz - (v.y + .5) * sz, (v.y + .5) * cz + v.x * sz - .5, v.z);
}
// les muscles du visage : déplace la tuile, corrige sa couleur, renvoie son étirement
float expression(inout vec3 p, inout vec3 k) {
  float s = mine.x, o = mine.y;
  vec3 q = p;
  float cote = p.x < -.0145 ? -1. : 1.;
  float u = (p.x + .0145) / .169, y = p.y + .175;
  float u2 = min(u * u, 1.6);
  // le sourire tire les coins vers l'extérieur et vers le haut
  float zone = exp(-pow(abs(u) / 1.65, 4.) - y * y / .0121);
  q.x += s * zone * .040 * u;
  // et les lèvres s'affinent en s'étirant
  if (r < 1.5) q.y -= s * .16 * y * max(1. - u * u, 0.) * exp(-y * y / .012);
  q.y += s * zone * (.056 * u2 - .012);
  q.z -= s * zone * .016 * u2;
  // les pommettes montent
  vec2 j = vec2(abs(p.x + .005) - .265, p.y - .055);
  float joue = exp(-dot(j, j) / .011);
  q.y += s * joue * .020;
  q.z += s * joue * .030;
  k *= 1. + s * joue * .07;
  // le pli du sourire, de l'aile du nez au coin des lèvres
  vec2 pli = vec2(abs(p.x + .0145) - mix(.225, .150, smoothstep(-.17, .0, p.y)), p.y + .075);
  k *= 1. - s * .17 * exp(-pli.x * pli.x / .00022 - pli.y * pli.y / .0042) * step(r, 1.5);
  if (r > 1.5) k = mix(k, vec3(.55, .30, .28), smoothstep(.74, .94, abs(u)));
  // les lèvres s'écartent, la mâchoire suit
  float arc = max(1. - u * u, 0.);
  if (r < 1.5) {
    if (y > 0.) q.y += o * .017 * sqrt(arc) * exp(-y * y / .006);
    else {
      float large = exp(-pow(abs(u) / 1.7, 4.));
      q.y -= o * .046 * mix(sqrt(arc), large, smoothstep(.0, .13, -y)) * (1. - smoothstep(.16, .44, -y));
    }
  }
  // sourcils
  vec2 b = vec2((abs(p.x) - .24) / .19, (p.y - .40) / .062);
  q.y += sourcils * .030 * exp(-dot(b * b, b * b));

  // yeux : le blanc, l'iris qui suit le regard, la paupière qui descend
  float g = p.x < 0. ? -.2218 : .2304;
  float v = (p.x - g) / .097;
  if (abs(v) < 1. && abs(p.y - .283) < .036 && r > .5 && r < 1.5) {
    float a = 1. - v * v;
    float haut = .2785 + .0265 * pow(a, .75), bas = .2775 - .0175 * a + s * .0085 * a;
    float f = p.x < 0. ? mine.z : mine.w;
    float bord = mix(haut, bas + .002, f);
    vec3 peau = vec3(.80, .625, .555);
    if (p.y < haut && p.y > bas) {
      vec2 d = vec2(p.x - g, p.y - .2845) - regard * vec2(.026, .007);
      float l = length(d);
      vec3 oeil = vec3(.93, .90, .88) * (1. - .30 * v * v) * (1. - .30 * smoothstep(.012, .0, haut - p.y));
      vec3 iris = mix(vec3(.40, .23, .14), vec3(.20, .11, .075), smoothstep(.012, .024, l));
      oeil = mix(iris, oeil, smoothstep(.0225, .0265, l));
      oeil = mix(vec3(.05, .035, .035), oeil, smoothstep(.0085, .0115, l));
      oeil = mix(vec3(1.), oeil, smoothstep(.0035, .0060, length(d - vec2(.008, .008))));
      k = oeil;
    }
    if (p.y > bord && p.y < haut + .009) k = mix(k, peau * (.93 + .10 * a), smoothstep(.0, .25, f));
    if (p.y <= bas && p.y > .2775 - .0175 * a - .003) k = peau * .9;
    float cil = 1. - smoothstep(.0025, .0065, abs(p.y - bord - .002));
    k = mix(k, vec3(.12, .08, .075), cil * .85);
  }
  p = q;
  return 1. + .30 * clamp(s + o, 0., 1.) * exp(-pow(abs(u) / 1.9, 4.) - y * y / .03) + .6 * sourcils * exp(-dot(b, b) * .28);
}
void main() {
  vec4 a = pa * 1.63835, b = pb * 1.63835;
  vec3 ca = ta.rgb, cb = tb.rgb;
  r = floor(ta.w * 255. + .5);
  float e = clamp(f * 1.7 - h.x * .7, 0., 1.);
  e = e * e * (3. - 2. * e);
  float vol = sin(e * 3.14159);
  float i = clamp(entree * 1.6 - h.y * .6, 0., 1.);
  i = 1. - pow(1. - i, 4.);
  vec3 dir = vec3(cos(h.z * 6.283), sin(h.z * 6.283), h.x * 2. - 1.);
  vec3 ici = a.xyz, ka = ca;
  float etire = 1.;
  if (visage > .5 && r > .5) etire = expression(ici, ka);
  if (r > 1.5) etire *= smoothstep(.02, .12, mine.y);
  vec3 o = mix(ici, b.xyz, e) + dir * vol * (.12 + .55 * h.w) + vec3(-dir.y, dir.x, 0.) * vol * .2;
  o = mix(dir * (1.1 + h.w) + o * .3, o, i);
  o = pivote(o);
  o.xy *= 1. / (1. - o.z * .16);
  vec2 p = o.xy * ech + centre;
  p.y += sin(T * .9) * .006;
  float lib0 = max(vol, 1. - i);
  vec2 d = p - souris;
  float q = exp(-dot(d, d) / .026) * actif;
  q *= 1. - visage * step(.5, r) * (1. - lib0);
  p += dir.xy * q * (.02 + .12 * h.w) + d * q * .3;
  o.z += q * .3;
  lib = clamp(max(max(vol, q), 1. - i), 0., 1.);
  ang = lib * (h.z - .5) * 5. + lib * T * (h.x - .5);
  vec3 n = pivote(normalize(mix(na.xyz, nb.xyz, e) + 1e-3));
  // lumière principale à gauche, contre-jour froid à droite
  float l = .84 + .24 * max(dot(n, vec3(-.42, .5, .76)), 0.);
  float bord = pow(clamp(1. - n.z, 0., 1.), 2.5) * max(n.x, 0.);
  c = mix(ka, cb, e) * l + vec3(.22, .36, .7) * bord * .22;
  float vue = smoothstep(-.12, .02, n.z);
  gl_Position = vec4(p.x / asp, p.y, clamp(-o.z * .3, -.95, .95), 1.);
  gl_PointSize = mix(a.w * etire, b.w, e) * ech * H * .5 * mix(2.1, 1.05 + .5 * h.w, lib) * max(vue, lib);
}`;

const FS = `
precision mediump float;
varying vec3 c;
varying float ang, lib;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float s = sin(ang), k = cos(ang);
  p = mat2(k, -s, s, k) * p * 1.5;
  vec2 q = abs(p) - .74;
  if (length(max(q, 0.)) - .24 > 0.) discard;
  // biseau : lumière en haut à gauche, ombre en bas à droite
  float r = smoothstep(-.34, 0., max(q.x, q.y) - .24);
  float l = dot(normalize(p + 1e-4), vec2(-.55, -.83));
  gl_FragColor = vec4(c * (1. + (.05 + .2 * lib) * l * r) + (.02 + .34 * lib) * r * max(l, 0.), 1.);
}`;

const G = 100;

// ---------- objets dessinés, grille de 100 par 100 ----------
const DESSINS = {
  magasin(c) {
    c.fillStyle = '#22336f'; c.fillRect(12, 36, 76, 52);
    c.fillStyle = '#ffd98a'; c.fillRect(18, 46, 40, 30);
    c.fillStyle = '#fff3d1'; c.fillRect(18, 46, 40, 9);
    // rayons
    ['#e2553d', '#2c7be5', '#1fa971', '#f2a91c', '#8a4fd6'].forEach((k, i) => { c.fillStyle = k; c.fillRect(21 + i * 7.4, 63 - (i % 3) * 2, 5, 13 + (i % 3) * 2); });
    c.fillStyle = '#101a44'; c.fillRect(64, 46, 18, 42);
    c.fillStyle = '#9fc4ff'; c.fillRect(66, 48, 14, 36);
    c.fillStyle = '#fff'; c.fillRect(67, 66, 2, 8);
    c.fillStyle = '#17225a'; c.fillRect(9, 88, 82, 5);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#fff' : '#ff5a3c';
      c.fillRect(6 + i * 11, 20, 11, 18);
      c.beginPath(); c.arc(11.5 + i * 11, 38, 5.5, 0, 7); c.fill();
    }
    c.fillStyle = '#c93b20'; c.fillRect(6, 17, 88, 4);
  },
  agence(c) {
    const cube = (x, y, w, h, t, g, d) => {
      const k = w / 2;
      const poly = (p, f) => { c.fillStyle = f; c.beginPath(); p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.fill(); };
      poly([[x - w, y], [x, y + k], [x, y + k + h], [x - w, y + h]], g);
      poly([[x, y + k], [x + w, y], [x + w, y + h], [x, y + k + h]], d);
      poly([[x, y - k], [x + w, y], [x, y + k], [x - w, y]], t);
      // fenêtres
      for (let j = 0; j * 9 + 8 < h; j++) for (let i = 0; i < 3; i++) {
        const l = w / 3.4;
        c.fillStyle = (i + j) % 3 ? '#fff2c4' : '#ffc04d';
        c.fillRect(x - w + 2 + i * l, y + 5 + j * 9 + i * l * 0.5, l * 0.55, 5);
        c.fillStyle = (i * 2 + j) % 3 ? '#ffe3a0' : '#ff9d3c';
        c.fillRect(x + 3 + i * l, y + k + 3 + j * 9 - i * l * 0.5, l * 0.55, 5);
      }
    };
    cube(26, 50, 19, 32, '#ffb48f', '#ff6a3d', '#d9431b');
    cube(74, 42, 19, 40, '#a9c6ff', '#3f78f0', '#1f4fc4');
    cube(50, 20, 21, 66, '#dfe8ff', '#2b3f94', '#17225a');
  },
  talents(c) {
    const tete = (x, y, s, peau, haut, cheveux) => {
      c.fillStyle = haut; c.beginPath(); c.ellipse(x, y + 21 * s, 14 * s, 13 * s, 0, Math.PI, 0); c.rect(x - 14 * s, y + 21 * s, 28 * s, 16 * s); c.fill();
      c.fillStyle = peau; c.fillRect(x - 3 * s, y + 5 * s, 6 * s, 6 * s);
      c.beginPath(); c.arc(x, y, 8.5 * s, 0, 7); c.fill();
      c.fillStyle = cheveux; c.beginPath(); c.arc(x, y - 1.5 * s, 9 * s, Math.PI * 1.02, -0.02 * Math.PI); c.fill();
    };
    tete(15, 40, 1, '#e8b08d', '#1fa971', '#3a2418');
    tete(85, 40, 1, '#8d5a3c', '#f2a91c', '#15100e');
    tete(32, 35, 1.12, '#c98a62', '#2c62e8', '#1b1412');
    tete(68, 35, 1.12, '#f0c3a2', '#8a4fd6', '#7a4522');
    tete(50, 31, 1.32, '#d9a27c', '#ff5a3c', '#241712');
  },
  terminal(c) {
    c.save();
    c.translate(46, 52); c.rotate(-0.12);
    c.fillStyle = '#17225a'; c.beginPath(); c.roundRect(-23, -42, 46, 84, 8); c.fill();
    c.fillStyle = '#26378a'; c.beginPath(); c.roundRect(-20, -39, 40, 78, 6); c.fill();
    c.fillStyle = '#25b56b'; c.fillRect(-16, -34, 32, 30);
    c.strokeStyle = '#fff'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, -19); c.lineTo(-2, -13); c.lineTo(9, -26); c.stroke();
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
      c.fillStyle = j === 3 ? ['#ff4d3d', '#ffc04d', '#35d07f'][i] : '#dfe8ff';
      c.fillRect(-15 + i * 11, 2 + j * 8.5, 8, 5.5);
    }
    c.restore();
    c.save();
    c.translate(80, 32); c.rotate(0.3);
    c.fillStyle = '#ff5a3c'; c.beginPath(); c.roundRect(-13, -20, 26, 41, 4); c.fill();
    c.fillStyle = '#ffd98a'; c.fillRect(-8, -14, 8, 7);
    c.fillStyle = '#ffb48f'; c.fillRect(5, -14, 3, 28);
    c.restore();
  },
};

// Une tuile tient sur 16 octets, envoyés tels quels à la carte graphique :
// x, y, z, taille en 1/20000 (int16), orientation (3 x int8, 1 vide), couleur et rôle (4 x uint8)
const OCTETS = 16;
const PAS = 20000;

// objet dessiné : une grille de cellules, la plus fine qui tient dans `max` tuiles
function objet(nom, max) {
  const c = document.createElement('canvas');
  for (let g = G; ; g -= 2) {
    c.width = c.height = g;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.scale(g / G, g / G);
    DESSINS[nom](x);
    const d = x.getImageData(0, 0, g, g).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] >= 128) n++;
    if (n > max) continue;
    const l = new Uint8Array(n * OCTETS);
    const p = new Int16Array(l.buffer);
    for (let i = 0, k = 0; i < g * g; i++) {
      if (d[i * 4 + 3] < 128) continue;
      p[k * 8] = (((i % g) + 0.5) / g * 2 - 1) * PAS;
      p[k * 8 + 1] = (1 - ((Math.floor(i / g) + 0.5) / g) * 2) * PAS;
      p[k * 8 + 3] = (2 / g) * PAS;
      l[k * OCTETS + 10] = 127;
      l.set(d.subarray(i * 4, i * 4 + 3), k * OCTETS + 12);
      k++;
    }
    return l;
  }
}

// tête en volume, reconstruite depuis trois selfies (format : voir scripts/tete/tete.py)
async function tete() {
  const lire = async () => { const r = await fetch(modele); if (!r.ok) throw new Error('tete.bin'); return r.arrayBuffer(); };
  let o = new Uint8Array(await lire().catch(() => new Promise((ok) => setTimeout(ok, 800)).then(lire)));
  // certains serveurs décompressent déjà le fichier
  if (o[0] === 0x1f && o[1] === 0x8b) o = new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = o.length / 15;
  const l = new Uint8Array(n * OCTETS);
  const p = new Int16Array(l.buffer);
  for (let k = 0; k < 4; k++) for (let i = 0, v = 0; i < n; i++) { v += o[k * 2 * n + i] | (o[(k * 2 + 1) * n + i] << 8); p[i * 8 + k] = v; }
  for (let k = 0; k < 7; k++) for (let i = 0, v = 0, d = k < 3 ? 8 + k : 9 + k; i < n; i++) { v += o[(8 + k) * n + i]; l[i * OCTETS + d] = v; }
  return l;
}

// de gauche à droite, avec un peu de désordre : le vol reste lisible
function rang(l) {
  const n = l.length / OCTETS;
  const p = new Int16Array(l.buffer);
  const cle = new Float64Array(n);
  // position et numéro de la tuile dans un même nombre : le tri natif suffit
  for (let i = 0; i < n; i++) cle[i] = Math.floor(p[i * 8] + 40000 + (Math.random() - 0.5) * 0.35 * PAS) * 131072 + i;
  cle.sort();
  const ordre = new Uint32Array(n);
  for (let i = 0; i < n; i++) ordre[i] = cle[i] % 131072;
  return ordre;
}

// attribut de la forme quittée, de la forme atteinte, type, décalage dans la tuile
const CHAMPS = [['pa', 'pb', 'SHORT', 0], ['na', 'nb', 'BYTE', 8], ['ta', 'tb', 'UNSIGNED_BYTE', 12]];

const alea = (n) => { const l = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(l.subarray(i, i + 65536)); return l; };

export async function initTuiles(gl, programme, noms) {
  const [premiere, prog] = await Promise.all([noms[0] === 'tete' ? tete() : objet(noms[0], 1e5), programme(gl, VS, FS)]);
  if (!prog) return null;
  const N = premiere.length / OCTETS;
  const formes = [];
  function forme(num) {
    if (formes[num]) return formes[num];
    const l = num ? objet(noms[num], N) : premiere;
    const n = l.length / OCTETS;
    const ordre = rang(l);
    const couches = Math.ceil(N / n);
    const source = new Uint32Array(l.buffer);
    const sortie = new Uint32Array(N * 4);
    const p = new Int16Array(sortie.buffer);
    for (let i = 0; i < N; i++) {
      const c = Math.floor((i * n) / N);
      const de = ordre[c] * 4;
      for (let k = 0; k < 4; k++) sortie[i * 4 + k] = source[de + k];
      // les tuiles en trop donnent de l'épaisseur à l'objet
      if (couches > 1) p[i * 8 + 2] = (0.09 - ((i - Math.ceil((c * N) / n)) * 0.18) / Math.max(1, couches - 1)) * PAS;
    }
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, sortie, gl.STATIC_DRAW);
    return (formes[num] = b);
  }
  forme(0);
  // les objets suivants se préparent un par un, sans bloquer l'arrivée de la tête
  let suivant = 1;
  const preparer = () => { if (suivant < noms.length && !gl.isContextLost()) { forme(suivant++); setTimeout(preparer, 90); } };
  setTimeout(preparer, 300);
  const hasard = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, hasard);
  gl.bufferData(gl.ARRAY_BUFFER, alea(N * 4), gl.STATIC_DRAW);
  const lieu = Object.fromEntries(['pa', 'pb', 'ta', 'tb', 'na', 'nb', 'h'].map((k) => [k, gl.getAttribLocation(prog.p, k)]));
  const lier = (k, buf, type, pas, ou) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(lieu[k]);
    gl.vertexAttribPointer(lieu[k], 4, gl[type], true, pas, ou);
  };
  let depart = 0;
  let actif = 0;
  const tour = [0, 0];
  const humeur = noms[0] === 'tete' ? creerHumeur() : null;
  let place = null;
  let proche = false;
  return {
    proche: () => proche,
    // un clic sur la tête la fait rire ou cligner de l'œil
    toucher([x, y]) {
      if (!humeur || !place || Math.hypot(x, (y - place.cy) * 0.8) > place.ech * 0.75) return false;
      humeur.toucher();
      return true;
    },
    dessiner({ k, f, s0, asp, decale, w, h, souris, vise, dt }) {
      depart ||= s0;
      const entree = Math.min(1, (s0 - depart) / 1.7);
      actif += ((vise ? 1 : 0) - actif) * Math.min(1, dt * 4);
      const etroit = asp < 0.95;
      const cy = etroit ? 0.36 : -0.04;
      // la tête regarde le pointeur ; sans pointeur, elle balaie la salle
      const cap = vise ? [Math.max(-1, Math.min(1, vise[0] / asp)) * 0.46, (cy - vise[1]) * 0.2] : [Math.sin(s0 * 0.55) * 0.42, Math.sin(s0 * 0.8) * 0.05];
      tour[0] += (cap[0] - tour[0]) * Math.min(1, dt * 3.5);
      tour[1] += (cap[1] - tour[1]) * Math.min(1, dt * 3.5);
      const ech = etroit ? Math.min(0.42, asp * 0.88) : Math.min(0.74, asp * 0.42);
      place = k === 0 && f < 0.2 && decale < 0.3 ? { cy, ech } : null;
      proche = !!(place && vise && Math.hypot(vise[0], vise[1] - cy) < ech * 0.7);
      const m = humeur?.avance({ s: s0 - depart, dt, cap, proche });
      
      const A = forme(Math.min(noms.length - 1, k));
      const B = forme(Math.min(noms.length - 1, k + 1));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(prog.p);
      CHAMPS.forEach(([x, y, type, ou]) => { lier(x, A, type, OCTETS, ou); lier(y, B, type, OCTETS, ou); });
      lier('h', hasard, 'UNSIGNED_BYTE', 0, 0);
      const u = prog.u;
      gl.uniform2f(u.centre, 0, cy + decale * 2);
      gl.uniform2fv(u.souris, souris);
      gl.uniform3f(u.tour, tour[0], tour[1] + (m?.hoche || 0) + (k === 0 ? battement() * 0.03 : 0), m?.penche || 0);
      if (m) { gl.uniform4fv(u.mine, m.mine); gl.uniform2fv(u.regard, m.regard); gl.uniform1f(u.sourcils, m.sourcils); }
      gl.uniform1f(u.visage, m && k === 0 ? 1 : 0);
      gl.uniform1f(u.f, Math.min(1, Math.max(0, (f - 0.12) / 0.76)));
      gl.uniform1f(u.T, s0);
      gl.uniform1f(u.asp, asp);
      gl.uniform1f(u.ech, ech);
      gl.uniform1f(u.H, h);
      gl.uniform1f(u.entree, entree);
      gl.uniform1f(u.actif, actif);
      gl.drawArrays(gl.POINTS, 0, N);
      gl.disable(gl.DEPTH_TEST);
      Object.values(lieu).forEach((l) => l > 0 && gl.disableVertexAttribArray(l));
    },
  };
}
