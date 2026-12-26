// La tête en surface lisse, éclairée comme un personnage de jeu de combat : peau brillante, mèches
// sculptées, contre-jour bleu, étincelles. Les tuiles de tuiles.js prennent le relais dès qu'elle se défait.
import maillage from './modeles/surface.bin?url';
import peau from './modeles/peau.webp?url';
import relief from './modeles/relief.webp?url';
import { octets } from './octets.js';

export const PIVOTE = `
vec3 tourne(vec3 v) {
  float cy = cos(tour.x), sy = sin(tour.x), cx = cos(tour.y), sx = sin(tour.y), cz = cos(tour.z), sz = sin(tour.z);
  v = vec3(v.x * cy + v.z * sy, v.y, v.z * cy - v.x * sy);
  v = vec3(v.x, v.y * cx - v.z * sx, v.z * cx + v.y * sx);
  return vec3(v.x * cz - v.y * sz, v.y * cz + v.x * sz, v.z);
}
vec3 pivote(vec3 v) { v = tourne(v + vec3(0., .5, 0.)); return v - vec3(0., .5, 0.); }
`;

// les muscles du visage ; cote = 1 au-dessus de la ligne des lèvres, -1 en dessous
export const MUSCLES = `
vec3 muscles(vec3 p, float r, float cote) {
  float s = mine.x, o = mine.y;
  vec3 q = p;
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
  // les lèvres s'écartent, la mâchoire suit
  float arc = max(1. - u * u, 0.);
  if (r < 1.5) {
    if (cote > 0.) q.y += o * .017 * sqrt(arc) * exp(-y * y / .006);
    else {
      float large = exp(-pow(abs(u) / 1.7, 4.));
      q.y -= o * .046 * mix(sqrt(arc), large, smoothstep(.0, .13, -y)) * (1. - smoothstep(.16, .44, -y));
    }
  }
  // sourcils
  vec2 b = vec2((abs(p.x) - .24) / .19, (p.y - .40) / .062);
  q.y += sourcils * .030 * exp(-dot(b * b, b * b));
  return q;
}
`;

const COMMUN = `
uniform vec2 centre;
uniform vec3 tour;
uniform vec4 mine;
uniform float sourcils, T, asp, ech;
`;

const PLACE = `
vec4 place(vec3 o) {
  o = pivote(o);
  o.xy *= 1. / (1. - o.z * .16);
  ici = o.xy * ech + centre;
  ici.y += sin(T * .9) * .006;
  return vec4(ici.x / asp, ici.y, clamp(-o.z * .3, -.95, .95), 1.);
}
`;

const LUMIERE = `
precision highp float;
uniform vec2 souris;
uniform float vu, actif, T;
varying vec2 ici;
varying vec3 repos, normale;
float hasard(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
// la surface se construit de bas en haut par petits carreaux, avec un bord d'énergie bleue
float apparait(float libre) {
  float h = hasard(floor(repos * 84. + 200.));
  float a = vu * 1.35 - (h * .3 + (repos.y + 1.02) * .5);
  vec2 d = ici - souris;
  float q = exp(-dot(d, d) / .026) * actif * libre;
  if (a < 0. || h < q * 2.2 || h < smoothstep(-.70, -.99, repos.y)) discard;
  return (1. - smoothstep(0., .13, a)) * step(vu, .999) + step(.04, q) * smoothstep(.12, 0., h - q * 2.2) * .5;
}
const vec3 CLE = vec3(-.53, .53, .66);
vec3 contre(vec3 n) {
  float f = 1. - clamp(n.z, 0., 1.);
  float d = smoothstep(.15, .9, n.x + n.y * .25), g = smoothstep(.35, .95, -n.x + n.y * .2);
  return vec3(.03, .40, 1.15) * pow(f, 2.0) * d * 2.2 + vec3(.05, .38, .95) * pow(f, 3.) * g * 1.5
    + vec3(1.25, .42, .08) * pow(f, 1.7) * smoothstep(.3, .95, n.x * .7 - n.y * .8) * .55;
}
vec3 ambiance(vec3 n) { return mix(vec3(.05, .07, .13), vec3(.19, .25, .36), n.y * .5 + .5); }
vec3 rendu(vec3 c, float energie) {
  c += vec3(.15, .75, 1.5) * energie * 2.2;
  c *= 1.06;
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  return pow(clamp(c, 0., 1.), vec3(1. / 2.2));
}
`;

const VS = `
attribute vec4 a;          // position, côté des lèvres
attribute vec4 n;          // orientation, rôle : 0 buste, 1 tête, 2 bouche
attribute vec2 t;
varying vec2 uv, ici;
varying vec3 repos, normale, lat;
varying float role;
${COMMUN}${PIVOTE}${MUSCLES}${PLACE}
void main() {
  vec3 p = a.xyz * 1.63835;
  role = floor(n.w * 127. + .5);
  repos = p;
  uv = t;
  vec3 m = n.xyz;
  if (role > .5 && p.z > -.05 && p.y < .62) {
    vec3 q = muscles(p, role, a.w);
    // la pommette qui se gonfle change l'orientation de la peau
    vec2 j = vec2(abs(p.x + .005) - .265, p.y - .055);
    m += vec3(j.x * sign(p.x), j.y, 0.) * exp(-dot(j, j) / .011) * mine.x * 4.5;
    p = q;
  }
  normale = tourne(normalize(m));
  lat = tourne(normalize(vec3(n.z, 0., -n.x) + 1e-4));
  gl_Position = place(p);
}`;

const FS = `
${LUMIERE}
uniform sampler2D couleur, creux;
uniform vec4 mine;
uniform vec2 regard;
varying vec2 uv;
varying vec3 lat;
varying float role;
void main() {
  float energie = apparait(role > .5 && repos.y < .62 ? 0. : 1.);
  vec3 p = repos, k = texture2D(couleur, uv).rgb, e = texture2D(creux, uv).rgb;
  vec3 n = normalize(normale);
  float lum = dot(k, vec3(.35, .5, .15));
  float chair = role > .5 ? smoothstep(.26, .50, lum) : smoothstep(.45, .6, lum) * step(k.b * 1.12, k.r);
  float ao = e.b, brille = mix(.10, .55, chair), dur = mix(16., 34., chair);
  vec3 haut = normalize(cross(n, normalize(lat)));
  vec2 g = (e.rg - .5) * (role > .5 ? 2.3 : 1.5);
  float u = (p.x + .0145) / .169, y = p.y + .175;
  vec3 oeil = vec3(0.);
  float estOeil = 0.;

  if (role > 1.5) {                       // dents et fond de la bouche
    float w = abs(fract((p.x + .0145) / .034 + .5) - .5);
    float bas = -.2235 + .0165 * (1. - pow(max(cos(w * 3.14159), 0.), .35)) + .012 * u * u;
    float dent = smoothstep(bas - .001, bas + .002, p.y) * step(abs(u), .93);
    k = mix(vec3(.20, .055, .06), vec3(.93, .905, .87) * (1. - .30 * u * u) * (1. - .28 * smoothstep(.44, .5, w)), dent);
    k = mix(k, vec3(.42, .19, .18), smoothstep(.84, .97, abs(u)));
    n = normalize(n + vec3((fract((p.x + .0145) / .034 + .5) - .5) * .9, .25, 0.));
    ao = mix(.35, .85, dent) * smoothstep(-.135, -.175, p.y); g = vec2(0.); chair = 0.; brille = dent * .8; dur = 60.;
  } else if (role > .5 && p.z > 0.) {
    float s = mine.x;
    // le pli du sourire et l'ombre sous la lèvre
    vec2 pli = vec2(abs(p.x + .0145) - mix(.225, .150, smoothstep(-.17, .0, p.y)), p.y + .075);
    ao *= 1. - s * .34 * exp(-pli.x * pli.x / .00016 - pli.y * pli.y / .0042);
    // lèvres : plus lisses, plus brillantes
    float levre = smoothstep(1., .75, abs(u)) * smoothstep(-.105, -.070, y + .02 * u * u) * smoothstep(.066, .040, y + .02 * u * u);
    brille += levre * .5; dur += levre * 34.;
    ao *= 1. - .55 * exp(-y * y / .000018) * smoothstep(1.15, .9, abs(u));
    // yeux
    float cx = p.x < 0. ? -.2218 : .2304, v = (p.x - cx) / .097;
    if (abs(v) < 1.12 && abs(p.y - .283) < .045) {
      float a = max(1. - v * v, 0.);
      float hautO = .2785 + .0265 * pow(a, .75), basO = .2775 - .0175 * a + s * .0085 * a;
      float f = p.x < 0. ? mine.z : mine.w, bord = mix(hautO, basO + .002, f);
      vec3 paupiere = vec3(.74, .50, .40);
      if (p.y < hautO && p.y > basO && abs(v) < 1.) {
        vec2 d = vec2(p.x - cx, p.y - .2850) - regard * vec2(.026, .007);
        float l = length(d), an = atan(d.y, d.x);
        vec3 blanc = vec3(.90, .87, .85) * (1. - .42 * pow(abs(v), 3.));
        blanc = mix(blanc, vec3(.75, .36, .30), smoothstep(.80, .98, v * sign(-p.x) ) * .7);
        float fibre = .75 + .25 * sin(an * 34. + sin(an * 9.) * 3.);
        vec3 iris = mix(vec3(.50, .27, .12), vec3(.16, .075, .04), smoothstep(.010, .023, l)) * fibre;
        iris *= 1. + 1.1 * smoothstep(.2, -1., d.y / .0225);
        vec3 c = mix(iris, blanc, smoothstep(.0225, .0245, l));
        c = mix(vec3(.02), c, smoothstep(.0085, .0100, l));
        c *= .50 + .50 * smoothstep(.0, .013, bord - p.y);       // ombre de la paupière
        oeil = c;
        oeil += vec3(1.) * smoothstep(.0050, .0036, length(d - vec2(-.008, .0085))) * 1.6;
        oeil += vec3(.25, .65, 1.) * smoothstep(.0040, .0020, length(d - vec2(.010, -.007))) * .6;
        estOeil = 1.;
      }
      if (p.y > bord && p.y < hautO + .009 && f > .01) { k = mix(k, paupiere * (.93 + .1 * a), smoothstep(0., .25, f)); estOeil = 0.; g *= 1. - f; }
      if (p.y <= basO && p.y > .2775 - .0175 * a - .004 && abs(v) < 1.) k = paupiere;
      float cil = (1. - smoothstep(.0022, .0052, abs(p.y - bord - .0018))) * smoothstep(1.1, .95, abs(v));
      k = mix(k, vec3(.045, .03, .03), cil * .92); estOeil *= 1. - cil;
      brille *= 1. - cil;
    }
  }
  // sous les mèches, le crâne reste noir
  if (role > .5 && role < 1.5) { float ch = (1. - chair) * smoothstep(.44, .54, p.y); k *= 1. - .72 * ch; brille *= 1. - ch; g *= 1. - ch; }
  // grain de peau, ou trame du tissu
  float grain = hasard(floor(vec3(p.xy * 620., 3.) + 900.)) - .5;
  if (role < .5) { g *= 1.4; g += vec2(sin(p.x * 900.), sin(p.y * 900.)) * .05 * (1. - chair); }
  n = normalize(n - normalize(lat) * g.x - haut * -g.y);

  vec3 alb = pow(k, vec3(2.2));
  vec3 L = normalize(CLE);
  float nl = dot(n, L);
  float sec = smoothstep(-.02, .95, nl);
  // sous la peau, la lumière rougit à la limite de l'ombre
  vec3 diffus = mix(vec3(sec), vec3(smoothstep(-.13, 1.02, nl), smoothstep(-.04, 1.05, nl), smoothstep(.0, 1.08, nl)), chair);
  vec3 H = normalize(L + vec3(0., 0., 1.));
  float nh = max(dot(n, H), 0.);
  float spec = (pow(nh, dur) * .55 + pow(nh, dur * 5.) * .9) * brille * (1. + grain * .9 * chair) * ao;
  vec3 c = alb * (diffus * vec3(1.80, 1.58, 1.36) * mix(ao, 1., .25) + ambiance(n) * ao * 1.15);
  c += spec * vec3(1., .95, .88) * sec;
  c += contre(n) * mix(.35, 1., ao) * (alb * 1.4 + .16 + brille * .25);
  if (estOeil > .5) c = pow(oeil, vec3(2.2)) * (.78 + .35 * max(normale.z, 0.));
  gl_FragColor = vec4(rendu(c, energie), 1.);
}`;

const VS_MECHE = `
attribute vec4 a;          // position, avancée le long de la mèche
attribute vec4 n;          // orientation, hasard
attribute vec4 t;          // direction de la mèche
varying vec2 ici;
varying vec3 repos, normale, fil;
varying float le, au;
${COMMUN}${PIVOTE}${PLACE}
void main() {
  vec3 p = a.xyz * 1.63835;
  le = a.w; au = n.w;
  repos = p;
  // les pointes bougent un peu, comme dans un souffle
  p += vec3(sin(T * 2.1 + n.w * 40. + p.y * 6.), cos(T * 1.7 + n.w * 31.), 0.) * .0045 * le * le;
  normale = tourne(n.xyz);
  fil = tourne(t.xyz);
  gl_Position = place(p);
}`;

const FS_MECHE = `
${LUMIERE}
varying vec3 fil;
varying float le, au;
void main() {
  float energie = apparait(1.);
  vec3 n = normalize(normale), f = normalize(fil), L = normalize(CLE);
  if (n.z < 0.) n = -n;
  vec3 alb = mix(vec3(.004, .0032, .0036), vec3(.015, .011, .010), le) * (.7 + .6 * au);
  float nl = smoothstep(-.25, .9, dot(n, L));
  vec3 H = normalize(L + vec3(0., 0., 1.));
  // reflet étiré en travers de la mèche
  float th = dot(normalize(f + n * (.10 + .12 * (au - .5))), H), re = pow(sqrt(max(1. - th * th, 0.)), 70.);
  float th2 = dot(normalize(f - n * .16), H), re2 = pow(sqrt(max(1. - th2 * th2, 0.)), 22.);
  float creux = smoothstep(.0, .45, le);
  vec3 c = alb * (nl * 1.9 + ambiance(n) * 1.2) * (.35 + .65 * creux);
  c += (vec3(.62, .70, .85) * re * .17 + vec3(.24, .17, .13) * re2 * .016) * nl * creux;
  c += contre(n) * (.03 + .22 * creux);
  gl_FragColor = vec4(rendu(c, energie), 1.);
}`;

// étincelles : elles montent autour du personnage
const VS_FEU = `
attribute vec4 a;
varying float vie, bleu;
varying vec2 sens;
uniform vec2 centre;
uniform float T, asp, ech, H, vu, elan;
void main() {
  float d = 2.6 + a.y * 3.4, v = fract(T / d + a.x), g = a.w * 6.283;
  vec2 p = vec2((a.z * 2. - 1.) * 1.25 + sin(v * 7. + g) * .10 * (.4 + a.x), -1.05 + v * (1.5 + a.w * .9));
  p.x *= 1. + elan * .25;
  p = p * ech + centre;
  vie = smoothstep(0., .08, v) * smoothstep(1., .45, v) * (.55 + .45 * sin(T * (9. + a.x * 14.) + g)) * vu;
  bleu = step(.80, a.x);
  sens = normalize(vec2(cos(v * 7. + g) * .28, 1.));
  gl_Position = vec4(p.x / asp, p.y, a.w > .5 ? -.6 : .6, 1.);
  gl_PointSize = (.020 + .050 * a.y * a.y) * ech * H * (1. + elan);
}`;
const FS_FEU = `
precision mediump float;
varying float vie, bleu;
varying vec2 sens;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.; p.y = -p.y;
  float l = dot(p, sens), w = dot(p, vec2(-sens.y, sens.x));
  float c = smoothstep(.17, .02, abs(w)) * smoothstep(.85, .1, abs(l)), h = smoothstep(1., 0., length(p));
  float a = (c + h * h * .28) * vie;
  vec3 k = mix(mix(vec3(1., .33, .04), vec3(1., .86, .5), c * .8), mix(vec3(.05, .55, 1.), vec3(.75, .95, 1.), c * .8), bleu);
  gl_FragColor = vec4(k, 1.) * clamp(a, 0., 1.);
}`;

function image(src) {
  return new Promise((ok, non) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => ok(i), () => ok(i)); i.onerror = non; i.src = src; });
}

// chaque mèche : un tube aplati qui s'affine, le long d'une courbe à quatre points
function coiffer(m, n) {
  const ANNEAUX = 6;
  const S = n * ANNEAUX * 4;
  const o = new ArrayBuffer(S * 16);
  const pos = new Int16Array(o);
  const oct = new Int8Array(o);
  const idx = new Uint16Array(n * (ANNEAUX - 1) * 4 * 6);
  const v = (k, i) => m[k * n + i] / 20000;
  const norme = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let q = 0;
  for (let i = 0; i < n; i++) {
    const P = [0, 1, 2, 3].map((k) => [v(k * 3, i), v(k * 3 + 1, i), v(k * 3 + 2, i)]);
    const larg = v(12, i);
    const al = v(13, i);
    for (let r = 0; r < ANNEAUX; r++) {
      const t = r / (ANNEAUX - 1);
      const b = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
      const d = [-3 * (1 - t) ** 2, 3 * (1 - t) ** 2 - 6 * t * (1 - t), 6 * t * (1 - t) - 3 * t * t, 3 * t * t];
      const c = [0, 1, 2].map((x) => P.reduce((s, p, k) => s + p[x] * b[k], 0));
      const f = norme([0, 1, 2].map((x) => P.reduce((s, p, k) => s + p[x] * d[k], 0)));
      // dehors = à l'opposé du centre du crâne
      const cote = norme(croix(f, norme([c[0], c[1] - 0.45, c[2] + 0.1])));
      const dehors = croix(cote, f);
      const w = larg * (0.55 + 0.45 * Math.min(1, t * 4)) * (1 - t ** 2.2) + 0.0006;
      for (let k = 0; k < 4; k++) {
        const g = i * ANNEAUX * 4 + r * 4 + k;
        const [x, y] = [[1, 0], [0, 0.55], [-1, 0], [0, -0.4]][k];
        const nn = norme([0, 1, 2].map((j) => cote[j] * x * 0.8 + dehors[j] * (y * 1.8 + 0.25)));
        for (let j = 0; j < 3; j++) {
          pos[g * 8 + j] = (c[j] + cote[j] * w * x + dehors[j] * w * y) * 20000;
          oct[g * 16 + 8 + j] = nn[j] * 127;
          oct[g * 16 + 12 + j] = f[j] * 127;
        }
        pos[g * 8 + 3] = t * 32767;
        oct[g * 16 + 11] = al * 127;
        if (r < ANNEAUX - 1) {
          const s = i * ANNEAUX * 4 + r * 4 + ((k + 1) % 4);
          idx.set([g, s, g + 4, s, s + 4, g + 4], q);
          q += 6;
        }
      }
    }
  }
  return [o, idx];
}

// rend la main à la page entre deux étapes de préparation
const souffle = () => new Promise((ok) => setTimeout(ok, 0));

export async function initSurface(gl, programme) {
  const [brut, im1, im2, corps, meche, feu] = await Promise.all([
    octets(maillage), image(peau), image(relief), programme(gl, VS, FS), programme(gl, VS_MECHE, FS_MECHE), programme(gl, VS_FEU, FS_FEU),
  ]);
  if (!corps || !meche || !feu) return null;
  const ent = new Uint16Array(brut.buffer, 0, 8);
  const levre = ent[6];
  const M = ent[7];
  const n = ent[0] * ent[1] + ent[2] * ent[3] + ent[4] * ent[5];
  // un plan par donnée, dans l'ordre où scripts/tete/surface.py les écrit
  const plan = (T, de, a) => new T(brut.slice(16 + n * de, 16 + n * a).buffer);
  const [p, no, uvs, co, ro] = [plan(Int16Array, 0, 6), plan(Int8Array, 6, 9), plan(Uint16Array, 9, 13), plan(Int8Array, 13, 14), plan(Int8Array, 14, 15)];
  const debut = 16 + n * 15 + (n % 2);
  const mechesBrutes = new Int16Array(brut.slice(debut, debut + M * 28).buffer);

  const som = new ArrayBuffer(n * 16);
  const s16 = new Int16Array(som);
  const s8 = new Int8Array(som);
  const u16 = new Uint16Array(som);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { s16[i * 8 + k] = p[k * n + i]; s8[i * 16 + 8 + k] = no[k * n + i]; }
    s16[i * 8 + 3] = co[i] * 32767;
    s8[i * 16 + 11] = ro[i];
    u16[i * 8 + 6] = uvs[i];
    u16[i * 8 + 7] = uvs[n + i];
  }
  await souffle();
  const tri = new Uint16Array(6 * [0, 2, 4].reduce((t, k) => t + (ent[k] - 1) * (ent[k + 1] - 1), 0));
  let z = 0;
  for (let g = 0, base = 0; g < 3; g++) {
    const [R, C] = [ent[g * 2], ent[g * 2 + 1]];
    for (let r = 0; r < R - 1; r++) {
      if (g === 0 && r === levre) continue; // la fente de la bouche
      for (let c = 0; c < C - 1; c++) { const a = base + r * C + c; tri[z++] = a; tri[z++] = a + 1; tri[z++] = a + C; tri[z++] = a + 1; tri[z++] = a + C + 1; tri[z++] = a + C; }
    }
    base += R * C;
  }
  const tampon = (type, d) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, d, gl.STATIC_DRAW); return b; };
  await souffle();
  const [mv, mi] = coiffer(mechesBrutes, M);
  await souffle();
  const F = 110;
  const B = {
    v: tampon(gl.ARRAY_BUFFER, som), i: tampon(gl.ELEMENT_ARRAY_BUFFER, tri), n: z,
    mv: tampon(gl.ARRAY_BUFFER, mv), mi: tampon(gl.ELEMENT_ARRAY_BUFFER, mi), mn: mi.length,
    f: tampon(gl.ARRAY_BUFFER, Float32Array.from({ length: F * 4 }, Math.random)),
  };
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const tex = [];
  for (const [i, im] of [im1, im2].entries()) {
    await souffle();
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.activeTexture(gl.TEXTURE0);
    tex.push(t);
  }

  // champs : nom, nombre, type, normalisé, décalage
  const poser = (pr, tamp, champs, pas) => {
    gl.useProgram(pr.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, tamp);
    pr.lieux ??= champs.map(([k]) => gl.getAttribLocation(pr.p, k));
    champs.forEach(([, nb, type, ou2], i) => {
      if (pr.lieux[i] < 0) return;
      gl.enableVertexAttribArray(pr.lieux[i]);
      gl.vertexAttribPointer(pr.lieux[i], nb, gl[type], type !== 'FLOAT', pas, ou2);
    });
  };
  const ranger = (pr) => pr.lieux.forEach((l) => l > 0 && gl.disableVertexAttribArray(l));
  const regler = (u, e) => {
    gl.uniform2f(u.centre, ...e.centre);
    gl.uniform3f(u.tour, ...e.tour);
    gl.uniform4fv(u.mine, e.mine);
    gl.uniform1f(u.sourcils, e.sourcils);
    gl.uniform2fv(u.souris, e.souris);
    for (const k of ['T', 'asp', 'ech', 'vu', 'actif']) gl.uniform1f(u[k], e[k]);
  };
  return {
    // la surface et les mèches, puis les étincelles par-dessus
    dessiner(e) {
      if (e.vu <= 0) return;
      gl.enable(gl.DEPTH_TEST);
      poser(corps, B.v, [['a', 4, 'SHORT', 0], ['n', 4, 'BYTE', 8], ['t', 2, 'UNSIGNED_SHORT', 12]], 16);
      regler(corps.u, e);
      gl.uniform2fv(corps.u.regard, e.regard);
      tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.uniform1i(corps.u.couleur, 4);
      gl.uniform1i(corps.u.creux, 5);
      gl.activeTexture(gl.TEXTURE0);
      // les faces tournées vers l'arrière ne sont pas calculées
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.i);
      gl.drawElements(gl.TRIANGLES, B.n, gl.UNSIGNED_SHORT, 0);
      ranger(corps);
      poser(meche, B.mv, [['a', 4, 'SHORT', 0], ['n', 4, 'BYTE', 8], ['t', 4, 'BYTE', 12]], 16);
      regler(meche.u, e);
      gl.cullFace(gl.FRONT);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.mi);
      gl.drawElements(gl.TRIANGLES, B.mn, gl.UNSIGNED_SHORT, 0);
      ranger(meche);
      gl.disable(gl.CULL_FACE);
      poser(feu, B.f, [['a', 4, 'FLOAT', 0]], 16);
      const u = feu.u;
      gl.uniform2f(u.centre, ...e.centre);
      for (const k of ['T', 'asp', 'ech', 'H', 'vu', 'elan']) gl.uniform1f(u[k], e[k]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, F);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      ranger(feu);
    },
  };
}
