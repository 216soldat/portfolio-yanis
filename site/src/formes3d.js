// Les objets de l'accueil, modelés en volumes simples : boutique, agence, équipe, terminal.
// Chaque sommet tient sur 16 octets : position et vide (int16, 1/20000), orientation et brillant (int8),
// couleur et lumière propre (uint8). Les tuiles de la transition sont tirées de ces mêmes surfaces.

export const OCTETS = 16;
export const PAS = 20000;
const { sin, cos, PI, sqrt, hypot, max } = Math;

const teinte = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// position puis rotations x, y, z
function repere([x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = []) {
  const [a, b, c, d, e, f] = [cos(rx), sin(rx), cos(ry), sin(ry), cos(rz), sin(rz)];
  const tourne = ([u, v, w]) => {
    [u, v] = [u * e - v * f, v * e + u * f];
    [v, w] = [v * a - w * b, w * a + v * b];
    return [u * c + w * d, v, w * c - u * d];
  };
  return { p: (q) => { const r = tourne(q); return [r[0] + x, r[1] + y, r[2] + z]; }, n: tourne };
}

function atelier() {
  const P = [];
  const M = [];
  const I = [];
  const pile = [];
  const poser = (p, n, k, brille, lueur) => {
    for (let i = pile.length - 1; i >= 0; i--) { p = pile[i].p(p); n = pile[i].n(n); }
    P.push(p);
    M.push([n, k, brille, lueur]);
    return P.length - 1;
  };
  const face = (a, b, c) => {
    // toujours dans le même sens, vu de l'extérieur
    const [A, B, C] = [P[a], P[b], P[c]];
    const u = [0, 1, 2].map((i) => B[i] - A[i]);
    const v = [0, 1, 2].map((i) => C[i] - A[i]);
    const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (hypot(...g) < 1e-9) return;
    const s = [a, b, c].reduce((t, i) => t + g[0] * M[i][0][0] + g[1] * M[i][0][1] + g[2] * M[i][0][2], 0);
    I.push(...(s >= 0 ? [a, b, c] : [a, c, b]));
  };
  const nappe = (L, C, boucle, point, k, brille, lueur) => {
    const t = [];
    for (let i = 0; i < L; i++) for (let j = 0; j < C; j++) t.push(poser(...point(i, j), k, brille, lueur));
    for (let i = 0; i < L - 1; i++) for (let j = 0; j < C - (boucle ? 0 : 1); j++) {
      const s = (j + 1) % C;
      const [a, b, c, d] = [t[i * C + j], t[i * C + s], t[(i + 1) * C + j], t[(i + 1) * C + s]];
      face(a, b, c); face(b, d, c);
    }
  };
  return {
    P, M, I,
    groupe(pos, rot, f) { pile.push(repere(pos, rot)); f(); pile.pop(); },
    // contour convexe [x, y, nx, ny] épaissi en z, arêtes adoucies
    prisme(contour, ep, b, k, { brille = 0.5, lueur = 0, pos, rot } = {}) {
      const c = teinte(k);
      pile.push(repere(pos, rot));
      const E = b > 0.1 ? 12 : b > 0.006 ? 4 : 2;
      const anneaux = [];
      for (const cote of [1, -1]) for (let i = 0; i <= E; i++) {
        const t = (cote > 0 ? 1 - i / E : i / E) * PI / 2;
        anneaux.push([b * (1 - cos(t)), cote * (ep / 2 - b + b * sin(t)), cos(t), cote * sin(t)]);
      }
      nappe(anneaux.length, contour.length, true, (i, j) => {
        const [r, z, l, nz] = anneaux[i];
        const [x, y, nx, ny] = contour[j];
        return [[x - nx * r, y - ny * r, z], [nx * l, ny * l, nz]];
      }, c, brille, lueur);
      const m = contour.reduce((s, q) => [s[0] + q[0] / contour.length, s[1] + q[1] / contour.length], [0, 0]);
      for (const cote of [1, -1]) {
        const n = [0, 0, cote];
        const o = poser([...m, cote * ep / 2], n, c, brille, lueur);
        const t = contour.map(([x, y, nx, ny]) => poser([x - nx * b, y - ny * b, cote * ep / 2], n, c, brille, lueur));
        t.forEach((a, j) => face(o, a, t[(j + 1) % t.length]));
      }
      pile.pop();
    },
    // profil [rayon, hauteur] tourné autour de la verticale, aplati en z
    tourner(profil, k, { brille = 0.5, lueur = 0, pos, rot, plat = 1, n = 36 } = {}) {
      pile.push(repere(pos, rot));
      nappe(profil.length, n, true, (i, j) => {
        const a = (j / n) * 2 * PI;
        const [r, y] = profil[i];
        const [r0, y0] = profil[max(0, i - 1)];
        const [r1, y1] = profil[Math.min(profil.length - 1, i + 1)];
        let v = [(y1 - y0) * cos(a), r0 - r1, (y1 - y0) * sin(a) / plat];
        if (hypot(...v) < 1e-9) v = [0, 1, 0];
        // profil décrit de bas en haut
        const l = hypot(...v);
        return [[r * cos(a), y, r * sin(a) * plat], v.map((q) => q / l)];
      }, teinte(k), brille, lueur);
      pile.pop();
    },
  };
}

const rect = (w, h, r, n = 7) => {
  const l = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => {
    for (let i = 0; i <= n; i++) { const a = (q + i / n) * PI / 2; l.push([sx * (w / 2 - r) + r * cos(a), sy * (h / 2 - r) + r * sin(a), cos(a), sin(a)]); }
  });
  return l;
};
const boule = (rx, ry, de = -PI / 2, a = PI / 2, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = de + ((a - de) * i) / n; return [max(0, rx * cos(t)), ry * sin(t)]; });
// profil arrondi : une courbe passe par tous les points
const lisser = (l, n = 5) => l.flatMap((b, i) => {
  if (i === l.length - 1) return [b];
  const [a, c, d] = [l[max(0, i - 1)], l[i + 1], l[Math.min(l.length - 1, i + 2)]];
  return Array.from({ length: n }, (_, j) => { const t = j / n; return [0, 1].map((k) => { const v = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); return k ? v : max(0, v); }); });
});
// boîte adoucie : largeur, hauteur, profondeur, rayon
const boite = (o, w, h, d, r, k, m) => o.prisme(rect(w, h, max(r, 0.004), r > 0.02 ? 7 : 3), d, Math.min(r, d / 2.2, 0.03), k, m);

const MODELES = {
  magasin(o) {
    const nuit = '#22336f';
    boite(o, 1.66, 0.09, 0.86, 0.03, '#17225a', { pos: [0, -0.80, 0.02] });
    boite(o, 1.46, 1.06, 0.06, 0.02, '#ffd98a', { pos: [0, -0.24, -0.28], brille: 0.1, lueur: 0.35 });
    boite(o, 0.09, 1.10, 0.66, 0.03, nuit, { pos: [-0.72, -0.24, 0] });
    boite(o, 0.09, 1.10, 0.66, 0.03, nuit, { pos: [0.72, -0.24, 0] });
    boite(o, 0.08, 1.02, 0.62, 0.03, nuit, { pos: [0.22, -0.26, 0] });
    boite(o, 1.53, 0.30, 0.68, 0.04, nuit, { pos: [0, 0.32, 0] });
    boite(o, 0.86, 0.22, 0.10, 0.03, '#2c418c', { pos: [-0.25, -0.66, 0.28] });
    // rayons garnis
    const tons = ['#e2553d', '#2c7be5', '#1fa971', '#f2a91c', '#8a4fd6'];
    [-0.42, -0.10].forEach((y, l) => {
      boite(o, 0.82, 0.035, 0.24, 0.012, '#fff3d1', { pos: [-0.25, y, -0.10] });
      for (let i = 0; i < 6; i++) {
        const h = 0.13 + ((i * 7 + l * 3) % 4) * 0.028;
        const x = -0.57 + i * 0.128;
        if ((i + l) % 3 === 1) o.tourner([[0, 0], [0.042, 0], [0.045, 0.01], [0.045, h * 0.7], [0.018, h * 0.88], [0.018, h * 1.1], [0, h * 1.1]], tons[(i + l * 2) % 5], { pos: [x, y + 0.018, -0.06], brille: 0.8, n: 20 });
        else boite(o, 0.09, h, 0.09, 0.014, tons[(i + l * 2) % 5], { pos: [x, y + 0.018 + h / 2, -0.06] });
      }
    });
    // porte
    boite(o, 0.40, 0.92, 0.04, 0.02, '#101a44', { pos: [0.475, -0.30, 0.24] });
    boite(o, 0.31, 0.78, 0.03, 0.02, '#9fc4ff', { pos: [0.475, -0.29, 0.262], brille: 1, lueur: 0.12 });
    boite(o, 0.022, 0.20, 0.03, 0.011, '#ffffff', { pos: [0.365, -0.32, 0.30], brille: 0.9 });
    // enseigne et store
    boite(o, 1.60, 0.07, 0.76, 0.03, '#c93b20', { pos: [0, 0.505, 0.02] });
    boite(o, 0.62, 0.23, 0.10, 0.08, '#17225a', { pos: [0, 0.68, 0.20] });
    boite(o, 0.42, 0.055, 0.03, 0.027, '#ffd98a', { pos: [0, 0.68, 0.255], lueur: 0.8 });
    o.groupe([0, 0.45, 0.36], [-0.72, 0, 0], () => {
      for (let i = 0; i < 9; i++) {
        const k = i % 2 ? '#fff6ec' : '#ff5a3c';
        const x = -0.72 + i * 0.18;
        boite(o, 0.178, 0.40, 0.035, 0.012, k, { pos: [x, -0.19, 0] });
      }
    });
    for (let i = 0; i < 9; i++) {
      const demi = Array.from({ length: 15 }, (_, j) => { const a = PI + (j / 14) * PI; return [0.089 * cos(a), 0.10 * sin(a), cos(a), sin(a)]; });
      o.prisme([...demi, [0.089, 0.03, 0.7, 0.7], [-0.089, 0.03, -0.7, 0.7]], 0.034, 0.006, i % 2 ? '#fff6ec' : '#ff5a3c', { pos: [-0.72 + i * 0.18, 0.150, 0.612] });
    }
  },
  agence(o) {
    o.groupe([0, -0.02, 0], [0.16, -0.62, 0], () => {
      boite(o, 1.62, 0.07, 1.10, 0.035, '#dfe8ff', { pos: [0, -0.83, 0] });
      const tour = (x, z, l, h, k, toit, pas) => {
        boite(o, l, h, l, 0.03, k, { pos: [x, -0.80 + h / 2, z], brille: 0.7 });
        boite(o, l * 0.86, 0.05, l * 0.86, 0.02, toit, { pos: [x, -0.80 + h + 0.018, z] });
        const n = 3;
        const e = Math.floor((h - 0.16) / pas);
        for (let j = 0; j < e; j++) for (let i = 0; i < n; i++) for (const cote of [0, 1]) {
          const u = (i - 1) * l * 0.28;
          const y = -0.80 + h - 0.13 - j * pas;
          const g = (i * 2 + j + cote) % 4;
          const m = { brille: 0.9, lueur: g ? 0.55 : 0.05 };
          const c = g === 0 ? '#8fb0f5' : g === 1 ? '#ffc65c' : '#ffe9b5';
          if (cote) boite(o, l * 0.19, pas * 0.56, 0.02, 0.012, c, { ...m, pos: [x + l / 2 + 0.002, y, z + u], rot: [0, PI / 2, 0] });
          else boite(o, l * 0.19, pas * 0.56, 0.02, 0.012, c, { ...m, pos: [x + u, y, z + l / 2 + 0.002] });
        }
      };
      tour(0.02, -0.18, 0.52, 1.60, '#2b3f94', '#dfe8ff', 0.165);
      tour(-0.50, 0.16, 0.44, 0.80, '#ff6a3d', '#ffb48f', 0.165);
      tour(0.52, 0.12, 0.44, 1.02, '#3f78f0', '#a9c6ff', 0.165);
      o.tourner([[0, 0], [0.012, 0], [0.012, 0.20], [0, 0.20]], '#ffffff', { pos: [0.02, 0.83, -0.18], n: 10 });
      o.tourner(boule(0.028, 0.028), '#ff5a3c', { pos: [0.02, 1.03, -0.18], lueur: 0.7, n: 16 });
      [[-0.06, 0.36], [0.12, 0.42], [-0.70, 0.46]].forEach(([x, z], i) => {
        o.tourner([[0, 0], [0.014, 0], [0.012, 0.10], [0, 0.10]], '#7a4522', { pos: [x, -0.80, z], n: 10 });
        o.tourner(boule(0.075 + i * 0.008, 0.10), '#1fa971', { pos: [x, -0.63, z], brille: 0.3, n: 22 });
      });
    });
  },
  talents(o) {
    const tete = (x, y, z, s, peau, haut, cheveux, coupe) => o.groupe([x, y, z], [0, -x * 0.35, 0], () => {
      const e = (l) => l.map(([a, b]) => [a * s, b * s]);
      const m = (px, py, pz) => ({ pos: [px * s, py * s, pz * s] });
      // buste, col, cou
      const epaule = Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * PI / 2; return [0.07 + 0.215 * cos(a) ** 0.8, -0.56 + 0.295 * sin(a) ** 0.9]; });
      o.tourner(e([[0, -0.86], [0.225, -0.86], [0.244, -0.852], [0.252, -0.83], [0.262, -0.76], [0.274, -0.68], [0.282, -0.61], ...epaule, [0, -0.265]]), haut, { ...m(0, 0, 0), plat: 0.72, brille: 0.25, n: 56 });
      o.tourner(e([[0.080, -0.30], [0.108, -0.28], [0.104, -0.245], [0.085, -0.235]]), haut, { ...m(0, 0, 0), brille: 0.25 });
      o.tourner(e([[0.072, -0.34], [0.070, -0.10]]), peau, { ...m(0, 0, 0), brille: 0.35 });
      o.tourner(e(boule(0.158, 0.192, -PI / 2, PI / 2, 24)), peau, { ...m(0, 0, 0.005), brille: 0.45, plat: 0.97, n: 40 });
      for (const c of [-1, 1]) o.tourner(e(boule(0.030, 0.045)), peau, { ...m(c * 0.156, -0.01, 0), brille: 0.4, n: 16 });
      // cheveux : une calotte penchée vers l'arrière, puis la coupe
      const k = { brille: 0.55 };
      o.tourner(e(boule(0.178, 0.205, -0.10, PI / 2, 16)), cheveux, { ...m(0, 0.022, -0.022), rot: [-0.42, 0, 0], ...k, n: 40 });
      if (coupe === 'long') {
        o.tourner(e(boule(0.186, 0.29, -PI / 2, PI / 2, 22)), cheveux, { ...m(0, -0.075, -0.075), ...k, plat: 0.62, n: 40 });
      } else if (coupe === 'chignon') o.tourner(e(boule(0.082, 0.078)), cheveux, { ...m(0, 0.245, -0.06), ...k });
      else if (coupe === 'boucles') {
        for (let i = 0; i < 26; i++) { const a = i * 2.4; const h = 0.35 + (i / 26) * 0.65; const r = sqrt(1 - h * h) * 0.172; o.tourner(e(boule(0.058, 0.056, -PI / 2, PI / 2, 8)), cheveux, { ...m(cos(a) * r, 0.035 + h * 0.175, sin(a) * r - 0.045), ...k, n: 14 }); }
      } else if (coupe === 'meche') o.tourner(e(boule(0.150, 0.070)), cheveux, { ...m(0.022, 0.128, 0.062), rot: [0.55, 0, -0.20], plat: 0.72, ...k });
    });
    tete(-0.68, 0.28, -0.34, 0.86, '#e8b08d', '#1fa971', '#3a2418', 'long');
    tete(0.68, 0.28, -0.34, 0.86, '#8d5a3c', '#f2a91c', '#15100e', 'boucles');
    tete(-0.36, 0.29, -0.06, 0.98, '#c98a62', '#2c62e8', '#1b1412', 'court');
    tete(0.36, 0.29, -0.06, 0.98, '#f0c3a2', '#8a4fd6', '#7a4522', 'chignon');
    tete(0, 0.30, 0.26, 1.14, '#d9a27c', '#ff5a3c', '#241712', 'meche');
  },
  terminal(o) {
    o.groupe([-0.10, -0.03, 0.02], [-0.20, 0.10, 0.12], () => { MODELES.boitier(o); MODELES.ecran(o); MODELES.coche(o); });
    o.groupe([0.60, 0.36, 0.20], [-0.10, -0.35, -0.30], () => {
      boite(o, 0.52, 0.82, 0.022, 0.06, '#ff5a3c', { brille: 0.9 });
      boite(o, 0.15, 0.13, 0.012, 0.025, '#ffd98a', { pos: [-0.10, 0.22, 0.012], brille: 1 });
      for (const y of [0.24, 0.20]) boite(o, 0.15, 0.006, 0.014, 0.003, '#c08a2c', { pos: [-0.10, y, 0.012] });
      boite(o, 0.055, 0.56, 0.010, 0.012, '#ffb48f', { pos: [0.16, 0, 0.0105] });
      o.prisme(rect(0.13, 0.13, 0.0649, 9), 0.010, 0.004, '#ffd1bd', { pos: [-0.12, -0.28, 0.0105] });
      o.prisme(rect(0.13, 0.13, 0.0649, 9), 0.012, 0.004, '#17225a', { pos: [-0.05, -0.28, 0.0108] });
    });
  },
  // le terminal en trois morceaux : sur la page Contact, l'écran change de couleur
  boitier(o) {
    boite(o, 0.90, 1.66, 0.20, 0.15, '#17225a', { brille: 0.8 });
    boite(o, 0.81, 1.57, 0.05, 0.12, '#26378a', { pos: [0, 0, 0.092], brille: 0.6 });
    boite(o, 0.70, 0.62, 0.03, 0.06, '#0c1336', { pos: [0, 0.40, 0.112], brille: 1 });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
      const k = j === 3 ? ['#ff4d3d', '#ffc04d', '#35d07f'][i] : '#e6edff';
      boite(o, 0.185, 0.118, 0.06, 0.04, k, { pos: [(i - 1) * 0.235, -0.06 - j * 0.168, 0.128], brille: 0.45 });
    }
    boite(o, 0.50, 0.035, 0.06, 0.015, '#0c1336', { pos: [0, 0.80, 0.05] });
  },
  ecran(o) { boite(o, 0.64, 0.56, 0.02, 0.04, '#25b56b', { pos: [0, 0.40, 0.122], brille: 1, lueur: 0.45 }); },
  coche(o) {
    const trait = (x0, y0, x1, y1, e) => {
      const l = hypot(x1 - x0, y1 - y0);
      boite(o, l + e, e, 0.022, e / 2, '#ffffff', { pos: [(x0 + x1) / 2, (y0 + y1) / 2, 0.136], rot: [0, 0, Math.atan2(y1 - y0, x1 - x0)], lueur: 0.9 });
    };
    trait(-0.15, 0.40, -0.045, 0.295, 0.072);
    trait(-0.045, 0.295, 0.17, 0.52, 0.072);
  },
  // le guide, en morceaux articulés ; l'écran du visage se reconnaît à sa lueur maximale
  robotTete(o) {
    o.prisme(rect(1.06, 0.80, 0.33, 14), 0.74, 0.30, '#f3f6ff', { pos: [0, 0.40, 0], brille: 0.7 });
    o.prisme(rect(0.86, 0.60, 0.24, 14), 0.10, 0.03, '#c9d4f2', { pos: [0, 0.40, 0.325], brille: 0.5 });
    o.prisme(rect(0.81, 0.55, 0.22, 14), 0.06, 0.025, '#0d1538', { pos: [0, 0.40, 0.365], brille: 0.9, lueur: 1 });
    for (const c of [-1, 1]) {
      o.prisme(rect(0.34, 0.34, 0.1699, 9), 0.12, 0.04, '#ff5a3c', { pos: [c * 0.535, 0.38, 0], rot: [0, PI / 2, 0], brille: 0.6 });
      o.prisme(rect(0.17, 0.17, 0.0849, 7), 0.03, 0.012, '#ffd1bd', { pos: [c * 0.60, 0.38, 0], rot: [0, PI / 2, 0], brille: 0.6 });
    }
    o.tourner([[0.05, 0.78], [0.045, 0.82], [0.018, 0.83], [0.016, 0.93]], '#c9d4f2', { n: 18 });
    o.tourner(boule(0.062, 0.062), '#ff5a3c', { pos: [0, 0.965, 0], lueur: 0.5, brille: 0.8, n: 24 });
  },
  robotCorps(o) {
    o.tourner(lisser([[0, -0.60], [0.14, -0.595], [0.24, -0.56], [0.305, -0.49], [0.335, -0.40], [0.335, -0.29], [0.31, -0.19], [0.265, -0.10], [0.20, -0.04], [0.13, -0.005], [0, 0]]), '#2f49b8', { plat: 0.84, brille: 0.45, n: 64 });
    o.tourner(lisser([[0.20, -0.075], [0.245, -0.055], [0.25, -0.02], [0.215, 0.005], [0.15, 0.015]]), '#ff5a3c', { plat: 0.86, brille: 0.35, n: 64 });
    // badge : une petite carte et sa coche
    o.groupe([0, -0.30, 0.279], [0.02, 0, 0], () => {
      boite(o, 0.23, 0.16, 0.03, 0.035, '#25b56b', { brille: 0.8, lueur: 0.35 });
      boite(o, 0.062, 0.022, 0.02, 0.01, '#ffffff', { pos: [-0.03, -0.012, 0.014], rot: [0, 0, -0.78], lueur: 0.6 });
      boite(o, 0.105, 0.022, 0.02, 0.01, '#ffffff', { pos: [0.023, 0.003, 0.014], rot: [0, 0, 0.82], lueur: 0.6 });
    });
    for (const c of [-1, 1]) o.tourner([[0.062, -0.72], [0.062, -0.52]], '#22336f', { pos: [c * 0.15, 0, 0], n: 18 });
  },
  robotBras(o) {
    o.tourner([...boule(0.062, 0.062, -PI / 2, 0, 5).map(([r, y]) => [r, y - 0.24]), ...boule(0.072, 0.072, 0, PI / 2, 6)], '#2f49b8', { brille: 0.45, n: 20 });
    o.tourner(boule(0.092, 0.092), '#f3f6ff', { pos: [0, -0.33, 0], brille: 0.6, n: 26 });
    o.tourner(boule(0.034, 0.055), '#f3f6ff', { pos: [0, -0.30, 0.085], rot: [0.5, 0, 0], brille: 0.6, n: 14 });
  },
  robotPied(o) {
    o.tourner(lisser([[0, -0.115], [0.115, -0.115], [0.135, -0.095], [0.138, -0.06], [0.12, -0.005], [0.085, 0.035], [0, 0.05]]), '#ff5a3c', { pos: [0, 0, 0.05], plat: 1.35, brille: 0.55, n: 48 });
    o.tourner([[0, -0.135], [0.125, -0.135], [0.145, -0.118], [0.142, -0.095], [0, -0.09]], '#f3f6ff', { pos: [0, 0, 0.05], plat: 1.35, n: 48 });
  },
};

export function modeler(nom) {
  const o = atelier();
  MODELES[nom](o);
  const n = o.P.length;
  const sommets = new Uint8Array(n * OCTETS);
  const p = new Int16Array(sommets.buffer);
  const s = new Int8Array(sommets.buffer);
  for (let i = 0; i < n; i++) {
    const [q, k, brille, lueur] = o.M[i];
    for (let j = 0; j < 3; j++) { p[i * 8 + j] = Math.round(o.P[i][j] * PAS); s[i * OCTETS + 8 + j] = Math.round(q[j] * 127); sommets[i * OCTETS + 12 + j] = k[j]; }
    s[i * OCTETS + 11] = Math.round(brille * 127);
    sommets[i * OCTETS + 15] = Math.round(lueur * 255);
  }
  return { sommets, faces: new Uint16Array(o.I), n };
}

// N tuiles réparties sur la surface, au prorata de l'aire des faces
export function eparpiller({ sommets, faces }, N) {
  const p = new Int16Array(sommets.buffer);
  const T = faces.length / 3;
  const cumul = new Float64Array(T);
  let aire = 0;
  for (let t = 0; t < T; t++) {
    const [a, b, c] = [faces[t * 3] * 8, faces[t * 3 + 1] * 8, faces[t * 3 + 2] * 8];
    const [x, y, z, u, v, w] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2], p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    aire += hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2;
    cumul[t] = aire;
  }
  const l = new Uint8Array(N * OCTETS);
  const q = new Int16Array(l.buffer);
  const taille = sqrt(aire / N) * 1.7;
  for (let i = 0, t = 0; i < N; i++) {
    const vise = ((i + Math.random()) / N) * aire;
    while (t < T - 1 && cumul[t] < vise) t++;
    let u = Math.random();
    let v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const [a, b, c] = [faces[t * 3], faces[t * 3 + 1], faces[t * 3 + 2]];
    for (let k = 0; k < 3; k++) q[i * 8 + k] = p[a * 8 + k] + (p[b * 8 + k] - p[a * 8 + k]) * u + (p[c * 8 + k] - p[a * 8 + k]) * v;
    q[i * 8 + 3] = taille;
    const de = (u + v < 0.5 ? a : u > v ? b : c) * OCTETS;
    for (let k = 8; k < 11; k++) l[i * OCTETS + k] = sommets[de + k];
    for (let k = 12; k < 15; k++) l[i * OCTETS + k] = sommets[de + k];
  }
  return l;
}
