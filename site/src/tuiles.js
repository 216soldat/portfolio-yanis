// Des milliers de petites tuiles qui forment un visage, puis se démontent au
// défilement pour construire l'objet suivant. Elles s'écartent sous la souris.

const VS = `
attribute vec4 a, b;      // x, y, z, taille
attribute vec3 ca, cb;    // couleur
attribute vec3 na, nb;    // orientation de la surface
attribute vec4 h;         // hasard
uniform vec2 centre, souris, tour;
uniform float f, T, asp, ech, H, entree, actif;
varying vec3 c;
varying float ang, lib;
vec3 pivote(vec3 v) {
  float cy = cos(tour.x), sy = sin(tour.x), cx = cos(tour.y), sx = sin(tour.y);
  v = vec3(v.x * cy + v.z * sy, v.y, v.z * cy - v.x * sy);
  return vec3(v.x, v.y * cx - v.z * sx, v.z * cx + v.y * sx);
}
void main() {
  float e = clamp(f * 1.7 - h.x * .7, 0., 1.);
  e = e * e * (3. - 2. * e);
  float vol = sin(e * 3.14159);
  float i = clamp(entree * 1.6 - h.y * .6, 0., 1.);
  i = 1. - pow(1. - i, 4.);
  vec3 dir = vec3(cos(h.z * 6.283), sin(h.z * 6.283), h.x * 2. - 1.);
  vec3 o = mix(a.xyz, b.xyz, e) + dir * vol * (.12 + .55 * h.w) + vec3(-dir.y, dir.x, 0.) * vol * .2;
  o = mix(dir * (1.1 + h.w) + o * .3, o, i);
  o = pivote(o);
  o.xy *= 1. / (1. - o.z * .16);
  vec2 p = o.xy * ech + centre;
  p.y += sin(T * .9) * .006;
  vec2 d = p - souris;
  float q = exp(-dot(d, d) / .026) * actif;
  p += dir.xy * q * (.02 + .12 * h.w) + d * q * .3;
  o.z += q * .3;
  lib = clamp(max(max(vol, q), 1. - i), 0., 1.);
  ang = lib * (h.z - .5) * 5. + lib * T * (h.x - .5);
  vec3 n = pivote(normalize(mix(na, nb, e) + 1e-3));
  // lumière principale à gauche, contre-jour froid à droite
  float l = .84 + .24 * max(dot(n, vec3(-.42, .5, .76)), 0.);
  float bord = pow(clamp(1. - n.z, 0., 1.), 2.5) * max(n.x, 0.);
  c = mix(ca, cb, e) * l + vec3(.22, .36, .7) * bord * .22;
  float vue = smoothstep(-.12, .02, n.z);
  gl_Position = vec4(p.x / asp, p.y, clamp(-o.z * .3, -.95, .95), 1.);
  gl_PointSize = mix(a.w, b.w, e) * ech * H * .5 * mix(2.1, 1.05 + .5 * h.w, lib) * max(vue, lib);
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
// 12 octets par tuile, position (3 x int16), orientation (3 x int8), couleur (3 x uint8)
const TAILLE = 0.0100;
const ZOOM = 1.02;
async function tete() {
  const r = await fetch('/models/tete.bin');
  if (!r.ok) throw new Error('tete.bin');
  const v = new DataView(await r.arrayBuffer());
  const l = [];
  for (let i = 0; i + 12 <= v.byteLength; i += 12) {
    const p = [0, 2, 4].map((k) => (v.getInt16(i + k, true) / 20000) * ZOOM);
    const n = [6, 7, 8].map((k) => v.getInt8(i + k) / 127);
    const c = [9, 10, 11].map((k) => v.getUint8(i + k) / 255);
    l.push([p[0], p[1] + 0.02, p[2], TAILLE * ZOOM, ...c, ...n]);
  }
  return l;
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
  const hasard = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, hasard);
  gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: N * 4 }, Math.random), gl.STATIC_DRAW);
  const lieu = Object.fromEntries(['a', 'b', 'ca', 'cb', 'na', 'nb', 'h'].map((k) => [k, gl.getAttribLocation(prog.p, k)]));
  const lier = (k, buf, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(lieu[k]);
    gl.vertexAttribPointer(lieu[k], n, gl.FLOAT, false, 0, 0);
  };
  let depart = 0;
  let actif = 0;
  const tour = [0, 0];
  return {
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
      const A = formes[Math.min(formes.length - 1, k)];
      const B = formes[Math.min(formes.length - 1, k + 1)];
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(prog.p);
      CHAMPS.forEach(([x, y, , n], i) => { lier(x, A[i], n); lier(y, B[i], n); });
      lier('h', hasard, 4);
      const u = prog.u;
      gl.uniform2f(u.centre, 0, cy + decale * 2);
      gl.uniform2fv(u.souris, souris);
      gl.uniform2fv(u.tour, tour);
      gl.uniform1f(u.f, Math.min(1, Math.max(0, (f - 0.12) / 0.76)));
      gl.uniform1f(u.T, s0);
      gl.uniform1f(u.asp, asp);
      gl.uniform1f(u.ech, etroit ? Math.min(0.42, asp * 0.88) : Math.min(0.74, asp * 0.42));
      gl.uniform1f(u.H, h);
      gl.uniform1f(u.entree, entree);
      gl.uniform1f(u.actif, actif);
      gl.drawArrays(gl.POINTS, 0, N);
      gl.disable(gl.DEPTH_TEST);
      Object.values(lieu).forEach((l) => l > 0 && gl.disableVertexAttribArray(l));
    },
  };
}
