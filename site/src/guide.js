// Le guide : un petit robot en 3D qui accueille le visiteur, puis l'accompagne jusqu'en bas de la page.
// Il a son propre petit canevas, déplacé en CSS : presque rien à calculer.
import { OCTETS } from './formes3d.js';
import { demander } from './atelier.js';
import { CORPS } from './robot.js';
import { LUMIERE } from './lumiere.js';
import { animer, leger } from './cadence.js';
import { lecture } from './defile.js';
import { battement } from './musique.js';

const VS = `
attribute vec4 a, n, t;
uniform mat4 os[6];
varying vec2 ici;
varying vec3 repos, normale, k, propre;
varying float brille, lueur, haut;
void main() {
  mat4 m = os[0];
  float i = a.w * 32.767;
  if (i > 4.5) m = os[5]; else if (i > 3.5) m = os[4]; else if (i > 2.5) m = os[3]; else if (i > 1.5) m = os[2]; else if (i > .5) m = os[1];
  propre = a.xyz * 1.63835; repos = propre; ici = propre.xy;
  vec4 p = m * vec4(propre, 1.);
  normale = mat3(m[0].xyz, m[1].xyz, m[2].xyz) * n.xyz;
  k = t.rgb; brille = n.w; lueur = t.w; haut = i < .5 ? smoothstep(.02, -.16, propre.y) : 1.;
  p.xy *= .86 / (1. - p.z * .14);
  gl_Position = vec4(p.x, p.y - .04, -p.z * .4, 1.);
}`;

const FS = `
${LUMIERE}
varying vec3 k, propre;
varying float brille, lueur, haut;
uniform vec4 mine;         // œil gauche, œil droit (1 = ouvert), joie, bouche
uniform vec2 regard;
float boite(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float arc(vec2 p, float r, float e) { p.y = p.y < 0. ? p.y * 1. : p.y; float d = abs(length(p) - r) - e; return p.y > 0. ? d : length(vec2(abs(p.x) - r, p.y)) - e; }
void main() {
  vec3 n = normalize(normale), L = normalize(CLE), V = vec3(0., 0., 1.);
  vec3 alb = pow(k, vec3(2.35));
  float jour = smoothstep(-.15, .95, dot(n, L));
  vec3 c = alb * (jour * vec3(1.25, 1.16, 1.06) + ambiance(n) * 1.75) * mix(.45, 1., haut);
  float visage = step(.97, lueur);
  if (visage < .5) c += alb * lueur * .9;
  vec3 r = reflect(-V, n);
  float fr = .04 + .7 * pow(1. - max(n.z, 0.), 4.);
  c += mix(vec3(.10, .14, .24), vec3(.75, .88, 1.1), smoothstep(-.3, .9, r.y)) * fr * (.2 + brille) * .6;
  c += smoothstep(.90, .97, dot(r, L)) * brille * .4;
  c += contre(n) * .12;
  if (visage > .5 && propre.z > .3) {
    vec2 p = propre.xy - vec2(0., .40) - regard * vec2(.055, .035);
    float d = 1.;
    for (float s = -1.; s < 2.; s += 2.) {
      vec2 q = p - vec2(s * .165, .045);
      float o = s < 0. ? mine.x : mine.y;
      float oeil = boite(q, vec2(.052, max(.012, .088 * o)), min(.05, max(.012, .088 * o)));
      d = min(d, mix(oeil, arc(q + vec2(0., .035), .062, .019), mine.z * step(.5, o)));
    }
    vec2 b = p - vec2(0., -.105);
    float y = b.y - b.x * b.x * 5.5 + .035;
    float trait = max(abs(y) - .013, abs(b.x) - .082);
    float ouvert = max(max(-y - .0, b.y - .024), abs(b.x) - .105);
    d = min(d, mix(trait, ouvert, step(.3, mine.w)));
    vec3 lum = mix(vec3(.25, .85, 1.), vec3(.75, 1., 1.), smoothstep(0., -.03, d));
    c += lum * (smoothstep(.005, -.005, d) * 1.25 + exp(-max(d, 0.) * 26.) * .16);
    // joues
    c += vec3(1., .25, .22) * .22 * mine.z * (exp(-dot(p - vec2(-.27, -.05), p - vec2(-.27, -.05)) * 420.) + exp(-dot(p - vec2(.27, -.05), p - vec2(.27, -.05)) * 420.));
  }
  gl_FragColor = vec4(rendu(c, 0.), 1.);
}`;

const doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const { sin, cos, PI, abs, exp, min, max } = Math;

// matrice : rotations z puis x puis y, écrasement vertical, position
function matrice(m, [x, y, z], rx, ry, rz, sx = 1, sy = 1) {
  const [a, b, c, d, e, f] = [cos(rx), sin(rx), cos(ry), sin(ry), cos(rz), sin(rz)];
  m.set([
    (c * e + d * b * f) * sx, a * f * sx, (-d * e + c * b * f) * sx, 0,
    (-c * f + d * b * e) * sy, a * e * sy, (d * f + c * b * e) * sy, 0,
    d * a, -b, c * a, 0, x, y, z, 1]);
  return m;
}
const fois = (o, a, b) => { for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) o[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; };

// ce que fait le robot à l'instant s ; geste : { nom, debut, duree }
export function poser(s, { geste, marche = 0, sens = 0, cap = [0, 0], rythme = 0 }) {
  const x = geste ? (s - geste.debut) / geste.duree : 2;
  const e = x > 0 && x < 1 ? doux(0, 0.18, x) * (1 - doux(0.8, 1, x)) : 0;
  const g = (nom) => (geste?.nom === nom ? e : 0);
  const saut = geste?.nom === 'saute' && x > 0 && x < 1 ? abs(sin(x * PI * 2)) : 0;
  const pas = s * 11;
  const c = (s + 1.3) % 3.7;
  const bat = c < 0.09 ? 1 - c / 0.09 : c < 0.22 ? (c - 0.09) / 0.13 : 1;
  const calme = 1 - marche;
  return {
    y: 0.16 * saut + abs(sin(pas)) * 0.05 * marche + sin(s * 1.9) * 0.008 * calme - rythme * 0.025,
    corps: [0, cap[0] * 0.35 + sens * 0.75 * marche + g('montre') * -0.35, sin(pas) * 0.05 * marche + sin(s * 0.8) * 0.015 * calme],
    ecrase: 1 - 0.05 * rythme + 0.03 * saut,
    tete: [cap[1] * 0.35 + g('salut') * -0.05 + 0.05 * marche, cap[0] * 0.45 + g('montre') * -0.25, sin(s * 0.9) * 0.03 + g('salut') * -0.12 + g('saute') * sin(s * 12) * 0.05 + (rythme - 0.5) * 0.06 * (rythme > 0 ? 1 : 0)],
    brasG: [sin(pas) * 0.7 * marche, 0, -0.18 - 0.04 * sin(s * 1.9) - g('saute') * 2.4 - g('montre') * 1.75],
    brasD: [-sin(pas) * 0.7 * marche, 0, 0.18 + 0.04 * sin(s * 1.9) + g('saute') * 2.4 + g('salut') * (2.45 + sin(s * 13) * 0.32)],
    piedG: [-sin(pas) * 0.5 * marche, max(0, -cos(pas)) * 0.07 * marche],
    piedD: [sin(pas) * 0.5 * marche, max(0, cos(pas)) * 0.07 * marche],
    mine: [bat, geste?.nom === 'montre' && e > 0.5 && x < 0.6 ? bat * 0.12 : bat, max(g('salut'), g('saute')) > 0.4 ? 1 : 0, max(g('salut'), g('saute'))],
  };
}

export async function initGuide(el) {
  if (!el) return;
  const section = document.querySelector('.keynote');
  const acte = document.querySelector('.acte');
  const suite = document.querySelector('.suite');
  const bulle = el.querySelector('.guide-bulle');
  const bouton = el.querySelector('button');
  const mots = JSON.parse(el.dataset.mots);
  const diapos = section.querySelectorAll('.diapo').length;
  const enGrand = el.dataset.grand === 'oui';
  const canvas = bouton.querySelector('canvas');
  const invite = bouton.querySelector('.guide-invite');
  let ouvert = null;
  const gl = canvas.getContext('webgl', { antialias: !leger(), alpha: true, powerPreference: 'low-power' });
  if (!gl) { el.remove(); return; }
  const { sommets, faces } = await demander({ nom: 'robot' });
  let u = null;
  let nb = 0;
  function preparer() {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const x = gl.createShader(type);
      gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(p, x);
    }
    ['a', 'n', 't'].forEach((k, i) => gl.bindAttribLocation(p, i, k));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('guide', gl.getProgramInfoLog(p), gl.getAttachedShaders(p).map((x) => gl.getShaderInfoLog(x)).join('')); return false; }
    gl.useProgram(p);
    nb = faces.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, sommets, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
    [['SHORT', 0], ['BYTE', 8], ['UNSIGNED_BYTE', 12]].forEach(([t, ou], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl[t], true, OCTETS, ou); });
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    u = Object.fromEntries(['os', 'mine', 'regard'].map((k) => [k, gl.getUniformLocation(p, k)]));
    return true;
  }
  if (!preparer()) { el.remove(); return; }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); u = null; });
  canvas.addEventListener('webglcontextrestored', () => { cote = 0; preparer(); });

  // ---- où il se tient ----
  let W = 0; let H = 0; let yActe = 0; let ySuite = 0;
  const defile = lecture(section);
  const mesurer = () => {
    W = document.documentElement.clientWidth; H = innerHeight;
    yActe = acte ? acte.getBoundingClientRect().top + scrollY : 1e9;
    ySuite = suite ? suite.getBoundingClientRect().top + scrollY : 1e9;
  };
  mesurer();
  new ResizeObserver(mesurer).observe(document.body);
  addEventListener('resize', mesurer);
  // étape : numéro de diapo, puis l'interaction, puis la suite
  const etape = () => {
    if (scrollY + H * 0.45 > ySuite) return diapos + 1;
    if (scrollY + H * 0.5 > yActe) return diapos;
    return defile.index();
  };
  function cible() {
    const etroit = W < 821;
    const petit = etroit ? min(112, W * 0.27) : max(150, min(215, H * 0.23));
    const coin = { x: W - petit * (etroit ? 0.6 : 0.62), y: H - petit * (etroit ? 0.62 : 0.58), h: petit };
    const cadre = ouvert?.cadre();
    if (cadre) {
      // sur téléphone il se perche sur le panneau, sinon il reste dessous
      if (etroit) return { x: W - petit * 0.7, y: cadre.top - petit * 0.3, h: petit };
      return coin;
    }
    if (!enGrand) return coin;
    const grand = etroit ? { x: W / 2, y: H * 0.35, h: min(H * 0.46, W * 0.98) } : { x: W / 2, y: H * 0.51, h: min(H * 0.72, W * 0.44) };
    // il va d'une place à l'autre de lui-même, sans suivre la molette
    return defile.index() === 0 && defile.visible() ? grand : coin;
  }

  let pointeur = null;
  let quand = 0;
  addEventListener('pointermove', (e) => { pointeur = [e.clientX, e.clientY]; quand = performance.now(); }, { passive: true });
  let geste = null;
  let prochain = 9;
  const faire = (nom, duree, s) => { geste = { nom, debut: s, duree }; prochain = s + 9 + Math.random() * 6; };
  let effacer = 0;
  function dire(texte, temps = W < 821 ? 2800 : 4200) {
    clearTimeout(effacer);
    bulle.classList.remove('visible');
    if (!texte) return;
    effacer = setTimeout(() => {
      bulle.textContent = texte;
      bulle.classList.add('visible');
      effacer = setTimeout(() => bulle.classList.remove('visible'), temps);
    }, 180);
  }
  // un clic ouvre la discussion
  let discussion = null;
  let parle = 0;
  bouton.addEventListener('click', async () => {
    dire('');
    if (!discussion) faire('saute', 1.1, performance.now() / 1000);
    discussion ??= import('./discussion.js').then((m) => m.initDiscussion({
      mail: el.dataset.mail,
      cv: el.dataset.cv,
      bouton,
      geste: (nom) => {
        const s = performance.now() / 1000;
        if (nom === 'cherche') faire('montre', 0.9, s);
        else { faire('salut', 1.8, s); parle = s + 1.6; }
      },
    }));
    try { const d = await discussion; ouvert = d; d.basculer(); } catch { discussion = null; }
  });

  const os = new Float32Array(96);
  const m1 = new Float32Array(16);
  const m2 = new Float32Array(16);
  const P = cible();
  P.y += enGrand ? 0 : P.h * 1.4; // il arrive par le bas
  const cap = [0, 0];
  let vit = 0;
  let marche = 0;
  let sens = 0;
  let cote = 0;
  let vue = -1;
  let attente = 0;
  const ne = performance.now() / 1000;
  const poses = CORPS.map((c) => c[1]);

  let tic = 0;
  function image(t, dt) {
    // sur une machine modeste : une image sur trois au repos, aucune pendant qu'un objet change
    if (leger() && marche < 0.05 && (section.classList.contains('scanne') || tic++ % 3)) return;
    const s = t / 1000;
    if (!u) return;
    const c = cible();
    const v = 1 - exp(-dt * 6);
    const x0 = P.x;
    for (const k of ['x', 'y', 'h']) P[k] += (c[k] - P[k]) * v;
    vit += ((P.x - x0) / dt / P.h - vit) * (1 - exp(-dt * 10));
    marche += (min(1, abs(vit) * 1.6) - marche) * (1 - exp(-dt * 8));
    if (marche < 0.004) marche = 0;
    sens += (Math.sign(vit) * min(1, abs(vit) * 2) - sens) * (1 - exp(-dt * 8));

    const e = etape();
    if (e !== vue) {
      // on ne parle qu'une fois arrivé, pas à chaque diapo traversée
      if (attente === 0) attente = s;
      if (s - attente > (vue < 0 ? 1.1 : 0.35)) {
        vue = e;
        attente = 0;
        const petit = W < 821;
        faire(e === 0 || e === diapos + 1 ? 'salut' : e >= diapos && !petit ? 'montre' : e % 2 ? 'montre' : 'saute', e === 0 ? 2.6 : e % 2 || e >= diapos ? 2.2 : 1.1, s);
        // sur téléphone, sa bulle couvrirait le texte de l'accueil
        if (!ouvert?.cadre() && !(petit && enGrand && e > 0 && e < diapos)) dire(mots[e]);
      }
    } else attente = 0;
    if (s > prochain && marche < 0.05) faire(['salut', 'saute', 'montre'][Math.floor(Math.random() * 3)], 1.6, s);

    // il regarde le pointeur, sinon la page
    const vise = pointeur && t - quand < 4000
      ? [max(-1, min(1, (pointeur[0] - P.x) / (W * 0.45))), max(-1, min(1, (pointeur[1] - P.y) / (H * 0.6)))]
      : [enGrand && e === 0 ? sin(s * 0.6) * 0.5 : -0.5 + sin(s * 0.5) * 0.3, sin(s * 0.7) * 0.15];
    const w = 1 - exp(-dt * 6);
    cap[0] += (vise[0] - cap[0]) * w;
    cap[1] += (vise[1] - cap[1]) * w;

    const p = poser(s, { geste, marche, sens, cap, rythme: battement() });
    if (s < parle && p.mine[2] < 0.5) p.mine[3] = sin(s * 17) > 0 ? 1 : 0;
    // la définition suit la taille affichée, par paliers
    const but = min(1000, Math.round((c.h * 1.16 * min(devicePixelRatio || 1, leger() ? 0.75 : 2)) / 64 + 0.5) * 64);
    if (but > cote || (but < cote && abs(P.h - c.h) < 2)) { cote = but; canvas.width = canvas.height = but; gl.viewport(0, 0, but, but); }
    matrice(m1, [0, p.y, 0], ...p.corps, 1 + (1 - p.ecrase) * 0.5, p.ecrase);
    const angles = [null, p.tete, p.brasG, p.brasD, null, null];
    for (let i = 0; i < 6; i++) {
      const [x, y, z] = poses[i];
      const pied = i === 4 ? p.piedG : i === 5 ? p.piedD : null;
      matrice(m2, [x, y + (pied ? pied[1] : 0), z], ...(pied ? [pied[0], 0, 0] : angles[i] || [0, 0, 0]));
      fois(os.subarray(i * 16, i * 16 + 16), m1, m2);
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(u.os, false, os);
    gl.uniform4fv(u.mine, p.mine);
    gl.uniform2f(u.regard, cap[0], -cap[1]);
    gl.drawElements(gl.TRIANGLES, nb, gl.UNSIGNED_SHORT, 0);

    const pop = doux(0, 0.5, s - ne);
    const l = P.h * 1.16;
    bouton.style.transform = `translate(${(P.x - l / 2).toFixed(1)}px, ${(P.y - l / 2).toFixed(1)}px) scale(${(l / 100).toFixed(4)})`;
    bouton.style.opacity = pop;
    const grand = P.h > 260;
    const etroit = W < 821;
    bulle.classList.toggle('dessus', !grand);
    // l'étiquette garde sa taille quand le robot change d'échelle
    invite.style.transform = `translate(-50%, 0) scale(${(100 / l).toFixed(4)})`;
    invite.classList.toggle('bas', !grand);
    invite.classList.toggle('cachee', !!ouvert?.cadre() || (grand && etroit));
    bulle.classList.toggle('serree', grand && etroit);
    bulle.style.transform = grand && etroit
      ? `translate(${(P.x + 20).toFixed(1)}px, ${(P.y - P.h * 0.40).toFixed(1)}px) translate(0, -100%)`
      : grand
      ? `translate(${(P.x + P.h * 0.23).toFixed(1)}px, ${(P.y - P.h * 0.50).toFixed(1)}px)`
      : `translate(${(W - (W < 821 ? 10 : 24)).toFixed(1)}px, ${(P.y - P.h * 0.56).toFixed(1)}px) translate(-100%, -100%)`;
  }
  animer(image);
}
