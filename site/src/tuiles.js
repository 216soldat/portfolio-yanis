// Les objets sont nets quand ils sont posés. Au défilement, ils se défont en milliers de petites
// tuiles qui volent construire le suivant. La première diapo est laissée au guide.

import { OCTETS } from './formes3d.js';
import { demander } from './atelier.js';
import { initObjets } from './objets.js';
import { PIVOTE } from './lumiere.js';

const VS = `
attribute vec4 pa, pb;    // x, y, z, taille
attribute vec4 ta, tb;    // couleur
attribute vec4 na, nb;    // orientation de la surface
attribute vec4 h;         // hasard
uniform vec2 centre;
uniform vec3 tour;
uniform float f, T, asp, ech, H, entree;
varying vec3 c;
varying float ang, lib;
${PIVOTE}
void main() {
  vec4 a = pa * 1.63835, b = pb * 1.63835;
  vec3 ca = ta.rgb, cb = tb.rgb;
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
  lib = clamp(max(vol, 1. - i), 0., 1.);
  ang = lib * (h.z - .5) * 5. + lib * T * (h.x - .5);
  vec3 n = tourne(normalize(mix(na.xyz, nb.xyz, e) + 1e-3));
  // même lumière que la surface lisse : clé chaude à gauche, contre-jour bleu
  float ls = .30 + .86 * smoothstep(-.1, .9, dot(n, vec3(-.53, .53, .66)));
  float bord = pow(clamp(1. - n.z, 0., 1.), 2.5) * max(n.x, 0.);
  c = mix(ca, cb, e) * ls + vec3(.12, .42, .85) * bord * .7;
  float vue = smoothstep(-.12, .02, n.z);
  gl_Position = vec4(p.x / asp, p.y, clamp(-o.z * .3 + .006, -.95, .95), 1.);
  gl_PointSize = mix(a.w, b.w, e) * ech * H * .5 * mix(2.1, 1.05 + .5 * h.w, lib) * max(vue, lib) * smoothstep(0., .25, i);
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

// attribut de la forme quittée, de la forme atteinte, type, décalage dans la tuile
const CHAMPS = [['pa', 'pb', 'SHORT', 0], ['na', 'nb', 'BYTE', 8], ['ta', 'tb', 'UNSIGNED_BYTE', 12]];

const alea = (n) => { const l = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(l.subarray(i, i + 65536)); return l; };

const N = 32000;

// noms : l'objet de chaque diapo à partir de la deuxième
export async function initTuiles(gl, programme, noms) {
  const [objets, prog] = await Promise.all([initObjets(gl, programme), programme(gl, VS, FS)]);
  if (!prog || !objets) return null;
  const formes = [];
  let froid = false;
  // les objets arrivent un par un, préparés en arrière-plan
  (async () => {
    for (let num = 0; num < noms.length; num++) {
      const m = await demander({ nom: noms[num], tuiles: N });
      if (gl.isContextLost()) return;
      objets.ajouter(num, m);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, m.tuiles, gl.STATIC_DRAW);
      formes[num] = b;
      await new Promise((r) => setTimeout(r, 40));
    }
    froid = true;
  })().catch((e) => console.warn('objets', e));
  const hasard = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, hasard);
  gl.bufferData(gl.ARRAY_BUFFER, alea(N * 4), gl.STATIC_DRAW);
  const lieu = Object.fromEntries(['pa', 'pb', 'ta', 'tb', 'na', 'nb', 'h'].map((k) => [k, gl.getAttribLocation(prog.p, k)]));
  const lier = (k, buf, type, pas, ou) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(lieu[k]);
    gl.vertexAttribPointer(lieu[k], 4, gl[type], true, pas, ou);
  };
  const tour = [0, 0];
  const borne = (x) => Math.max(0, Math.min(1, x));
  return {
    // à dessiner une fois hors de vue : la carte graphique se prépare avant la première transition
    aChauffer: () => froid && !(froid = false),
    // rend false quand il n'y a rien à montrer
    dessiner({ k, f, s0, asp, decale, h, vise, dt }) {
      if (k === 0 && f < 0.12) return false;
      const etroit = asp < 0.95;
      const cy = etroit ? 0.36 : -0.04;
      const cap = vise ? [Math.max(-1, Math.min(1, vise[0] / asp)) * 0.46, (cy - vise[1]) * 0.2] : [Math.sin(s0 * 0.55) * 0.42, Math.sin(s0 * 0.8) * 0.05];
      tour[0] += (cap[0] - tour[0]) * Math.min(1, dt * 3.5);
      tour[1] += (cap[1] - tour[1]) * Math.min(1, dt * 3.5);
      const ech = etroit ? Math.min(0.42, asp * 0.88) : Math.min(0.74, asp * 0.42);
      const der = noms.length - 1;
      const kB = Math.min(der, k);
      const kA = Math.max(0, Math.min(der, k - 1));
      const A = formes[kA];
      const B = formes[kB];
      if (!A || !B) return false;
      const fixe = k > der;
      const netA = k === 0 ? 0 : fixe ? 1 : 1 - borne((f - 0.13) / 0.15);
      const netB = fixe ? 0 : borne((f - 0.83) / 0.12);
      const vol = borne((f - 0.16) / 0.67);
      const e = { centre: [0, cy + decale * 2], tour: [...tour, 0], T: s0, asp, ech };
      // une forme nette et complète cache ses tuiles : inutile de les dessiner
      if (netA < 1 && netB < 1) {
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.useProgram(prog.p);
        CHAMPS.forEach(([x, y, type, ou]) => { lier(x, A, type, OCTETS, ou); lier(y, B, type, OCTETS, ou); });
        lier('h', hasard, 'UNSIGNED_BYTE', 0, 0);
        const u = prog.u;
        gl.uniform2f(u.centre, ...e.centre);
        gl.uniform3f(u.tour, ...e.tour);
        // le premier objet se construit à partir de rien
        gl.uniform1f(u.f, k === 0 ? 0 : vol);
        gl.uniform1f(u.entree, k === 0 ? vol : 1);
        gl.uniform1f(u.T, s0);
        gl.uniform1f(u.asp, asp);
        gl.uniform1f(u.ech, ech);
        gl.uniform1f(u.H, h);
        gl.drawArrays(gl.POINTS, 0, N);
        gl.disable(gl.DEPTH_TEST);
        Object.values(lieu).forEach((l) => l > 0 && gl.disableVertexAttribArray(l));
      }
      objets.dessiner(kA, { ...e, vu: netA });
      objets.dessiner(kB, { ...e, vu: netB });
      return true;
    },
  };
}
