// La présentation : un fond de soie, de vrais textes, et sur l'accueil un objet qu'un laser de caisse
// scanne pour le changer en l'objet suivant. Rien n'est lié à la molette : chaque passage se joue seul.
import { animer, jauger, leger } from './cadence.js';
import { rgb } from './couleur.js';
import { demander } from './atelier.js';
import { lecture } from './defile.js';
import { decouper } from './mouvement.js';
import { initObjets } from './objets.js';
import { programme, toile } from './toile.js';

const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';
const SOIE = `
precision highp float;
uniform vec2 R;
uniform float T;
uniform vec3 c0, c1, c2;
void main() {
  vec2 p = (gl_FragCoord.xy * 2. - R) / R.y, q = p * .62;
  for (float i = 1.; i < 5.; i++)
    q += .72 / i * sin(i * 1.25 * q.yx + T * vec2(.13, .10) + i * vec2(1.7, 2.3));
  float f = .5 + .5 * sin(q.x * 1.25 + q.y * .7);
  float g = .5 + .5 * sin(q.y * 1.6 - q.x * .8 + 1.2);
  vec3 c = mix(c0, c1, smoothstep(.08, .85, f));
  c = mix(c, c2, smoothstep(.62, 1., g) * .85);
  c += c2 * .2 * pow(1. - abs(sin(q.x * 1.7 + q.y)), 9.);
  // zone calme sous le texte
  vec2 z = p * vec2(.42, .95);
  c = mix(c, c0, .6 * exp(-dot(z, z)));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 200.;
  gl_FragColor = vec4(c, 1.);
}`;

// le fond est flou par nature : calculé en petit puis agrandi, il ne coûte presque rien
function fond(defile) {
  const canvas = document.querySelector('.lumiere');
  return toile(canvas, { alpha: false, antialias: false, powerPreference: 'low-power' }, async (gl, c) => {
    jauger(gl);
    const soie = await programme(gl, VERT, SOIE);
    if (!soie) return null;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(soie.p);
    const css = getComputedStyle(document.documentElement);
    ['c0', 'c1', 'c2'].forEach((k) => gl.uniform3fv(soie.u[k], rgb(css.getPropertyValue(`--${k}`).trim())));
    let sale = true;
    const tailler = () => {
      const e = Math.min(1, 560 / Math.max(c.clientWidth, c.clientHeight, 1));
      c.width = Math.max(2, Math.round(c.clientWidth * e));
      c.height = Math.max(2, Math.round(c.clientHeight * e));
      gl.viewport(0, 0, c.width, c.height);
      gl.uniform2f(soie.u.R, c.width, c.height);
      sale = true;
    };
    tailler();
    const ro = new ResizeObserver(tailler);
    ro.observe(c);
    // la présentation passée, ou sur une machine lente, le fond ne bouge plus
    const stop = animer((t) => {
      if (!sale && (leger() || !defile.visible())) return;
      sale = false;
      gl.uniform1f(soie.u.T, t / 1000 + 20);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }, 40);
    return () => { stop(); ro.disconnect(); };
  });
}

const doux = (x) => { const t = Math.min(1, Math.max(0, x)); return t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; };

// un objet par diapo, à partir de la deuxième
function objets(section, defile) {
  const canvas = section.querySelector('.objet');
  if (!canvas) return null;
  const noms = section.dataset.objets.split(' ');
  const laser = section.querySelector('.laser');
  return toile(canvas, { alpha: true, antialias: !leger(), powerPreference: 'high-performance' }, async (gl, c) => {
    const o = await initObjets(gl, programme);
    if (!o) return null;
    let actif = true;
    (async () => {
      for (let i = 0; i < noms.length && actif && !gl.isContextLost(); i++) {
        o.ajouter(i, await demander({ nom: noms[i] }));
        await new Promise((r) => setTimeout(r, 60));
      }
    })().catch((e) => console.warn('objets', e));

    let la = -1; // l'objet posé, -1 : aucun
    let va = -1;
    let debut = 0;
    let duree = 0;
    let vide = true;
    const tour = [0, 0];
    let vise = null;
    let quand = 0;
    const suivre = (e) => { vise = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; quand = performance.now(); };
    addEventListener('pointermove', suivre, { passive: true });
    let repos = 0;
    const stop = animer((t, dt) => {
      if (!defile.visible()) return;
      const veut = defile.index() - 1;
      if (!duree && veut !== la && (veut < 0 || o.pret(veut))) {
        va = veut;
        debut = t;
        duree = 900;
        section.classList.add('scanne');
      }
      let x = duree ? (t - debut) / duree : 0;
      if (x >= 1) {
        la = va;
        duree = 0;
        x = 0;
        section.classList.remove('scanne');
      }
      if (la < 0 && !duree) {
        if (!vide) { gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); vide = true; }
        return;
      }
      // au repos, la respiration est lente : une machine modeste n'en dessine qu'une image sur trois
      if (!duree && leger() && repos++ % 3) return;
      vide = false;
      const cote = Math.min(1100, Math.round(c.clientWidth * (leger() ? (duree ? 0.42 : 0.75) : Math.min(devicePixelRatio || 1, 1.6))));
      if (c.width !== cote) { c.width = c.height = cote; gl.viewport(0, 0, cote, cote); }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const s = t / 1000;
      const cap = vise && t - quand < 3500 ? [vise[0] * 0.46, vise[1] * 0.16] : [Math.sin(s * 0.55) * 0.42, Math.sin(s * 0.8) * 0.05];
      for (const i of [0, 1]) tour[i] += (cap[i] - tour[i]) * (1 - Math.exp(-dt * 3.5));
      const e = doux(x);
      const sens = va > la ? 1 : -1;
      // pendant le scan, l'objet fait un tour complet : l'ancien et le nouveau tournent ensemble
      const base = { centre: [0, 0], tour: [tour[0] + e * Math.PI * 2 * sens, tour[1], 0], T: s, asp: 1, ech: 0.74, fin: leger() ? 0 : 1 };
      if (!duree) o.dessiner(la, { ...base, coupe: [0, 0] });
      else {
        const ligne = sens * (1.12 - 2.24 * e);
        o.dessiner(la, { ...base, coupe: [ligne, -sens] });
        o.dessiner(va, { ...base, coupe: [ligne, sens] });
        laser.style.transform = `translateY(${(-ligne * 37).toFixed(2)}cqh)`;
      }
    });
    return () => { actif = false; stop(); removeEventListener('pointermove', suivre); section.classList.remove('scanne'); };
  });
}

// la goutte de verre : une simple image déplacée, jamais recalculée
function goutte(section, defile) {
  const g = section.querySelector('.goutte');
  if (!g) return;
  const P = [innerWidth * 0.72, innerHeight * 0.34];
  let vise = null;
  let quand = 0;
  addEventListener('pointermove', (e) => { vise = [e.clientX, e.clientY]; quand = performance.now(); }, { passive: true });
  animer((t, dt) => {
    if (!defile.visible()) return;
    const s = t / 1000;
    const b = vise && t - quand < 3500 ? vise : [innerWidth * (0.5 + 0.34 * Math.sin(s * 0.42)), innerHeight * (0.5 + 0.3 * Math.sin(s * 0.61 + 1))];
    for (const i of [0, 1]) P[i] += (b[i] - P[i]) * (1 - Math.exp(-dt * 3));
    g.style.transform = `translate(${P[0].toFixed(1)}px, ${P[1].toFixed(1)}px)`;
  });
}

export function initScene(section) {
  const defile = lecture(section);
  const diapos = [...section.querySelectorAll('.diapo')];
  diapos.forEach((d) => decouper(d.querySelector('h1, h2')));
  let la = -1;
  const poser = () => {
    const i = defile.index();
    document.documentElement.classList.toggle('debut', i === 0 && scrollY < innerHeight * 0.12);
    if (i === la) return;
    la = i;
    diapos.forEach((d, k) => { d.classList.toggle('la', k === i); d.classList.toggle('passee', k < i); });
  };
  poser();
  addEventListener('scroll', poser, { passive: true });
  addEventListener('resize', poser);
  fond(defile);
  objets(section, defile);
  goutte(section, defile);
  window.scenePrete = true;
  return defile;
}
