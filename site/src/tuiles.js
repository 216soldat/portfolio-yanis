// Des milliers de petites tuiles qui forment un visage, puis se démontent au
// défilement pour construire l'objet suivant. Elles s'écartent sous la souris.

import { battement } from './musique.js';

const VS = `
attribute vec4 a, b;      // x, y, z, taille
attribute vec3 ca, cb;    // couleur
attribute vec3 na, nb;    // orientation de la surface
attribute vec4 h;         // hasard
attribute float r;        // rôle : 0 fixe, 1 visage, 2 intérieur de la bouche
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
  float e = clamp(f * 1.7 - h.x * .7, 0., 1.);
  e = e * e * (3. - 2. * e);
  float vol = sin(e * 3.14159);
  float i = clamp(entree * 1.6 - h.y * .6, 0., 1.);
  i = 1. - pow(1. - i, 4.);
  vec3 dir = vec3(cos(h.z * 6.283), sin(h.z * 6.283), h.x * 2. - 1.);
  vec3 pa = a.xyz, ka = ca;
  float etire = 1.;
  if (visage > .5 && r > .5) etire = expression(pa, ka);
  if (r > 1.5) etire *= smoothstep(.02, .12, mine.y);
  vec3 o = mix(pa, b.xyz, e) + dir * vol * (.12 + .55 * h.w) + vec3(-dir.y, dir.x, 0.) * vol * .2;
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
  vec3 n = pivote(normalize(mix(na, nb, e) + 1e-3));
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

// objet dessiné : une grille de cellules, la plus fine qui tient dans `max` tuiles
function objet(nom, max) {
  const c = document.createElement('canvas');
  for (let g = G; ; g -= 2) {
    c.width = c.height = g;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.scale(g / G, g / G);
    DESSINS[nom](x);
    const d = x.getImageData(0, 0, g, g).data;
    const l = [];
    for (let i = 0; i < g * g; i++) {
      if (d[i * 4 + 3] < 128) continue;
      l.push([((i % g) + 0.5) / g * 2 - 1, 1 - ((Math.floor(i / g) + 0.5) / g) * 2, 0, 2 / g, d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, 0, 0, 1]);
    }
    if (l.length <= max) return l;
  }
}

// tête en volume, reconstruite depuis trois selfies :
// 14 octets par tuile, position (3 x int16), orientation (3 x int8), couleur (3 x uint8),
// rôle (uint8, voir l'attribut r) et côté en dix-millièmes (uint8)
const ZOOM = 1.02;
async function tete() {
  const r = await fetch('/models/tete.bin');
  if (!r.ok) throw new Error('tete.bin');
  const v = new DataView(await r.arrayBuffer());
  const l = [];
  for (let i = 0; i + 14 <= v.byteLength; i += 14) {
    const p = [0, 2, 4].map((k) => (v.getInt16(i + k, true) / 20000) * ZOOM);
    const n = [6, 7, 8].map((k) => v.getInt8(i + k) / 127);
    const c = [9, 10, 11].map((k) => v.getUint8(i + k) / 255);
    l.push([p[0], p[1] + 0.02, p[2], (v.getUint8(i + 13) / 1e4) * ZOOM, ...c, ...n, v.getUint8(i + 12)]);
  }
  return l;
}

// l'humeur de la tête : un grand sourire à l'arrivée, puis elle vit toute seule
export function creerHumeur(hasard = Math.random) {
  const mine = [0.25, 0, 0, 0];
  const regard = [0, 0];
  let sourcils = 0;
  let clin = 3.2; // prochain battement de paupières
  let scene = { nom: 'salut', debut: 1.9, duree: 2.8 };
  let suivante = 9;
  let rang = 0;
  let s = 0;
  const cloche = (x) => (x <= 0 || x >= 1 ? 0 : Math.min(1, Math.min(x, 1 - x) * 4.5));
  const doux = (x) => x * x * (3 - 2 * x);
  return {
    toucher() {
      scene = { nom: rang++ % 2 ? 'clin' : 'rire', debut: s, duree: rang % 2 ? 1.9 : 1.6 };
      suivante = s + 7;
    },
    avance({ s: maintenant, dt, cap, proche }) {
      s = maintenant;
      if (s > suivante) {
        scene = { nom: ['clin', 'salut', 'curieux'][Math.floor(hasard() * 3)], debut: s, duree: 2.2 };
        suivante = s + 7 + hasard() * 5;
      }
      const x = (s - scene.debut) / scene.duree;
      const e = doux(cloche(x));
      const nom = scene.nom;
      const but = [
        Math.max(0.8 + 0.1 * Math.sin(s * 0.7), proche ? 1 : 0, e * (nom === 'curieux' ? 0.5 : 1)),
        Math.max(proche ? 0.7 : 0.3 + 0.08 * Math.sin(s * 0.7 + 1), e * { salut: 0.85, rire: 1, clin: 0.35, curieux: 0 }[nom]),
      ];
      if (nom === 'rire') but[1] *= 0.8 + 0.2 * Math.sin(s * 17);
      const v = 1 - Math.exp(-dt * 9);
      mine[0] += (but[0] - mine[0]) * v;
      mine[1] += (but[1] - mine[1]) * v;
      // battement : fermeture vive, ouverture plus lente
      if (s > clin + 0.24) { clin = s + (hasard() < 0.18 ? 0.12 : 2 + hasard() * 3); }
      const c = s - clin;
      const bat = c < 0 ? 0 : c < 0.08 ? c / 0.08 : Math.max(0, 1 - (c - 0.08) / 0.16);
      const oeil = nom === 'clin' ? doux(Math.min(1, cloche(x) * 1.4)) : 0;
      const plisse = nom === 'rire' ? e * 0.14 : mine[1] * 0.04;
      mine[2] = Math.max(bat, plisse);
      mine[3] = Math.max(bat, plisse, oeil);
      const leve = Math.max(e * { salut: 1, rire: 0.6, clin: 0.35, curieux: 1 }[nom], proche ? 0.5 : 0);
      sourcils += (leve - sourcils) * v;
      const w = 1 - Math.exp(-dt * 12);
      regard[0] += (Math.max(-1, Math.min(1, cap[0] * 2.1)) - regard[0]) * w;
      regard[1] += (Math.max(-1, Math.min(1, -cap[1] * 4)) - regard[1]) * w;
      return {
        mine, regard, sourcils,
        penche: Math.sin(s * 0.63) * 0.018 + e * { salut: 0.05, rire: -0.03, clin: -0.07, curieux: 0.08 }[nom],
        hoche: nom === 'rire' ? Math.sin(s * 17) * 0.022 * e : nom === 'salut' ? Math.sin(x * 9.4) * 0.05 * e : 0,
      };
    },
  };
}

const CHAMPS = [['a', 'b', 0, 4], ['ca', 'cb', 4, 3], ['na', 'nb', 7, 3]];

export async function initTuiles(gl, programme, noms) {
  const prog = programme(gl, VS, FS);
  if (!prog) return null;
  const premiere = noms[0] === 'tete' ? await tete() : objet(noms[0], 1e6);
  const N = premiere.length;
  const formes = noms.map((nom, rang) => {
    const l = rang ? objet(nom, N) : premiere;
    // de gauche à droite, avec un peu de désordre : le vol reste lisible
    l.sort((p, q) => p[0] - q[0] + (Math.random() - 0.5) * 0.5);
    const couches = Math.ceil(N / l.length);
    const donnees = CHAMPS.map(([, , , n]) => new Float32Array(N * n));
    for (let i = 0; i < N; i++) {
      const c = Math.floor((i * l.length) / N);
      const p = l[c];
      CHAMPS.forEach(([, , debut, n], j) => { for (let k = 0; k < n; k++) donnees[j][i * n + k] = p[debut + k]; });
      // les tuiles en trop donnent de l'épaisseur à l'objet
      if (couches > 1) donnees[0][i * 4 + 2] = 0.09 - ((i - Math.ceil((c * N) / l.length)) * 0.18) / Math.max(1, couches - 1);
    }
    return donnees.map((d) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      return b;
    });
  });
  const roles = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, roles);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from(premiere, (t) => t[10] || 0), gl.STATIC_DRAW);
  const hasard = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, hasard);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: N * 4 }, Math.random), gl.STATIC_DRAW);
  const lieu = Object.fromEntries(['a', 'b', 'ca', 'cb', 'na', 'nb', 'h', 'r'].map((k) => [k, gl.getAttribLocation(prog.p, k)]));
  const lier = (k, buf, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(lieu[k]);
    gl.vertexAttribPointer(lieu[k], n, gl.FLOAT, false, 0, 0);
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
      const entree = Math.min(1, (s0 - depart) / 2.4);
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
      
      const A = formes[Math.min(formes.length - 1, k)];
      const B = formes[Math.min(formes.length - 1, k + 1)];
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(prog.p);
      CHAMPS.forEach(([x, y, , n], i) => { lier(x, A[i], n); lier(y, B[i], n); });
      lier('h', hasard, 4);
      lier('r', roles, 1);
      const u = prog.u;
      gl.uniform2f(u.centre, 0, cy + decale * 2);
      gl.uniform2fv(u.souris, souris);
      gl.uniform3f(u.tour, tour[0], tour[1] + (m?.hoche || 0) + (k === 0 ? battement() * 0.035 : 0), m?.penche || 0);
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
