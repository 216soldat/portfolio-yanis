// Scène plein écran en direct (WebGL, aucun rendu préalable).
// Un fond de soie lumineuse, les titres, et une lentille de verre liquide :
// elle suit le pointeur, déforme ce qu'elle recouvre, puis grandit au défilement
// pour révéler la diapo suivante.

import { initTuiles } from './tuiles.js';
import { rgb } from './couleur.js';

const POLICE = '"Geist Variable", system-ui, sans-serif';

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const SOIE = `
precision highp float;
uniform vec2 R;
uniform float T, calme;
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
  gl_FragColor = vec4(mix(c, c0, calme * exp(-dot(z, z))), 1.);
}`;

const FRAG = `
precision highp float;
uniform vec2 R, M, G;
uniform float rM, rG, zoom, passe, decale, textes, clair, lisse;
uniform vec3 encre;
uniform sampler2D A, B, S, P;

vec3 fond(vec2 p, float dedans) {
  vec2 v = p * R.y / R * .5 + .5, u = v - vec2(0., decale);
  vec3 c = texture2D(S, v).rgb;
  if (u.y > 0.) {
    float a = texture2D(A, u).a;
    if (dedans > .5) a = mix(a, texture2D(B, u).a, passe);
    c = mix(c, encre, a * textes);
  }
  // quatre lectures décalées : les contours du personnage sont lissés
  vec2 k = vec2(.42, .16) / R, j = vec2(-.16, .42) / R;
  vec4 o = lisse > .5 && dedans < .5 ? (texture2D(P, v + k) + texture2D(P, v - k) + texture2D(P, v + j) + texture2D(P, v - j)) * .25 : texture2D(P, v);
  return c * (1. - o.a) + o.rgb;
}
float goutte(vec2 p) {
  float a = length(p - M) - rM, b = length(p - G) - rG, k = .16;
  float h = clamp(.5 + .5 * (b - a) / k, 0., 1.);
  return mix(b, a, h) - k * h * (1. - h);
}
void main() {
  vec2 p = (gl_FragCoord.xy * 2. - R) / R.y;
  float px = 2. / R.y, d = goutte(p);
  vec3 dehors = fond(p, 0.) * (1. - mix(.3, .16, clair) * exp(-max(d, 0.) * 11.));
  vec3 col = dehors;
  if (d < px) {
    vec2 e = vec2(.004, 0.);
    vec2 n = vec2(goutte(p + e.xy) - goutte(p - e.xy), goutte(p + e.yx) - goutte(p - e.yx));
    n /= max(length(n), 1e-5);
    float t = clamp(-d / .15, 0., 1.);
    float b = pow(1. - t, 2.2) * .2;
    vec2 q = mix(M, p, zoom);
    vec3 v = vec3(0.);
    // dispersion : chaque couleur traverse le verre avec son propre angle
    for (float i = 0.; i < 3.; i++) {
      float s = i / 2.;
      vec3 w = max(vec3(1. - s * 2., 1. - abs(s * 2. - 1.), s * 2. - 1.), 0.);
      v += fond(q - n * b * (.9 + s * .2), 1.) * w;
    }
    float bord = pow(1. - t, 9.), l = dot(n, normalize(vec2(-.55, .83)));
    v *= 1. - clair * .3 * pow(1. - t, 5.) * (1. - .7 * abs(l));
    v += bord * (.12 + .8 * pow(abs(l), 3.));
    v += .10 * pow(1. - t, 2.) * max(l, 0.) + .025;
    col = mix(dehors, v, smoothstep(px, -px, d));
  }
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 180.;
  gl_FragColor = vec4(col, 1.);
}`;

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// largeur d'un texte, mesurée une seule fois puis mise à l'échelle du corps demandé
const largeurs = new Map();
function largeur(ctx, texte) {
  const [, poids, corps] = ctx.font.match(/^(\d+) ([\d.]+)px/) || [];
  if (!corps) return ctx.measureText(texte).width;
  const cle = `${poids}|${texte}`;
  if (!largeurs.has(cle)) largeurs.set(cle, ctx.measureText(texte).width / corps);
  return largeurs.get(cle) * corps;
}

// coupe le texte en lignes de longueurs proches
function lignes(ctx, texte, max) {
  const couper = (w) => {
    const l = [''];
    for (const m of texte.split(' ')) {
      const essai = l.at(-1) ? `${l.at(-1)} ${m}` : m;
      if (l.at(-1) && largeur(ctx, essai) > w) l.push(m); else l[l.length - 1] = essai;
    }
    return l;
  };
  const base = couper(max);
  let bas = max / 3;
  let haut = max;
  for (let i = 0; i < 12; i++) {
    const w = (bas + haut) / 2;
    const l = couper(w);
    if (l.length > base.length || l.some((x) => largeur(ctx, x) > w)) bas = w; else haut = w;
  }
  return couper(haut);
}

// objet = true : le titre à gauche de l'objet central, la suite à sa droite
function dessiner(canvas, W, H, ech, titre, sous, objet) {
  canvas.width = W * ech;
  canvas.height = H * ech;
  const c = canvas.getContext('2d');
  c.scale(ech, ech);
  c.fillStyle = '#fff';
  c.textBaseline = 'alphabetic';
  const etroit = W < 700 || W / H < 0.95;
  const gras = (s) => { c.font = `650 ${s}px ${POLICE}`; c.letterSpacing = `${-s * 0.045}px`; };
  const fin = (s) => { c.font = `450 ${s}px ${POLICE}`; c.letterSpacing = '0px'; };
  const regler = (texte, s, max, haut) => {
    for (; s > 24; s *= 0.95) {
      gras(s);
      const l = lignes(c, texte, max);
      if (l.length * s <= haut && l.every((x) => largeur(c, x) <= max)) return [s, l];
    }
    return [s, lignes(c, texte, max)];
  };
  const bloc = (l, x, y, pas) => { for (const t of l) { c.fillText(t, x, y); y += pas; } return y; };

  if (objet && !etroit) {
    const col = (W - Math.min(H * 0.74, W * 0.44)) / 2 - W * 0.045;
    // deux phrases dans le titre : une de chaque côté
    const deux = titre.match(/^(.+?[.!?]) (.+)$/);
    const [s, g] = regler(deux ? deux[1] : titre, Math.min(W * 0.085, 150), col, H * 0.6);
    c.textAlign = 'left';
    bloc(g, W * 0.045, H / 2 - (g.length * s) / 2 + s * 0.8, s * 0.98);
    const dx = W * 0.955 - col;
    const s2 = Math.max(18, Math.min(27, W * 0.0175));
    let y = H / 2;
    if (deux) {
      const [sd, d] = regler(deux[2], s, col, H * 0.45);
      y = bloc(d, dx, H / 2 - (g.length * s) / 2 + sd * 0.8, sd * 0.98) - sd * 0.45;
    }
    fin(s2);
    const l2 = lignes(c, sous, col * 0.92);
    bloc(l2, dx, deux ? y + s2 : y - (l2.length * s2 * 1.4) / 2 + s2, s2 * 1.4);
    return;
  }
  const max = W * (etroit ? 0.88 : 0.84);
  const place = objet ? H * 0.3 : H * 0.52;
  const [s, l] = regler(titre, Math.min(W * (etroit ? 0.15 : 0.108), H * 0.21, 190), max, place);
  const s2 = Math.max(17, Math.min(26, W * 0.019));
  fin(s2);
  const l2 = sous ? lignes(c, sous, Math.min(max, 640)) : [];
  const total = l.length * s * 0.98 + (l2.length ? s * 0.32 + l2.length * s2 * 1.4 : 0);
  c.textAlign = 'center';
  gras(s);
  let y = (objet ? H * 0.73 - total / 2 : (H - total) / 2) + s * 0.78;
  y = bloc(l, W / 2, y, s * 0.98) + s * 0.32 - s * 0.78 + s2 * 0.8;
  fin(s2);
  bloc(l2, W / 2, y, s2 * 1.4);
}

// la carte graphique compile de son côté : on attend sans figer la page
async function programme(gl, vs, fs) {
  const parallele = gl.getExtension('KHR_parallel_shader_compile');
  const p = gl.createProgram();
  const morceaux = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(p, s);
    return s;
  });
  gl.bindAttribLocation(p, 0, 'a');
  gl.linkProgram(p);
  for (let i = 0; parallele && i < 400 && !gl.isContextLost() && !gl.getProgramParameter(p, parallele.COMPLETION_STATUS_KHR); i++) await attendre(8);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error(gl.getProgramInfoLog(p), ...morceaux.map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  return { p, u: new Proxy({}, { get: (o, k) => (o[k] ??= gl.getUniformLocation(p, k)) }) };
}

function cible(gl) {
  const o = { fb: gl.createFramebuffer(), tex: gl.createTexture(), prof: gl.createRenderbuffer(), w: 0, h: 0 };
  o.taille = (w, h) => {
    o.w = Math.max(1, w); o.h = Math.max(1, h);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.bindTexture(gl.TEXTURE_2D, o.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, o.w, o.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, o.prof);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, o.w, o.h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.prof);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  return o;
}

// La carte graphique peut décrocher (veille, mise à jour, trop d'onglets) : la scène se remonte alors
// toute seule sur un canevas neuf. Si rien n'y fait, la page reste lisible en texte simple.
export async function initScene(section) {
  const racine = document.documentElement;
  let scene = null;
  let essais = 0;
  async function lancer() {
    const canvas = document.querySelector('.lumiere');
    const fin = new AbortController();
    canvas.addEventListener('webglcontextlost', async (e) => {
      e.preventDefault();
      fin.abort();
      canvas.replaceWith(canvas.cloneNode());
      await attendre(400 + 900 * essais);
      if (essais++ < 4 && await lancer()) { setTimeout(() => { essais = 0; }, 15000); return; }
      racine.classList.remove('gl');
    }, { signal: fin.signal });
    // une page quittée rend sa mémoire graphique ; au retour en arrière, elle se remonte
    addEventListener('pagehide', (e) => { if (e.persisted) canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext(); }, { signal: fin.signal });
    const s = await monter(section, canvas, fin.signal).catch((e) => { console.error(e); return null; });
    if (s && !fin.signal.aborted) scene = s;
    return s;
  }
  if (!await lancer()) { racine.classList.remove('gl'); return null; }
  window.scenePrete = true;
  return {
    arret: (i) => scene.arret(i), courante: () => scene.courante(), dansKeynote: () => scene.dansKeynote(), fin: () => scene.fin(),
    get N() { return scene.N; },
  };
}

async function monter(section, canvas, signal) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const formes = section.dataset.objets?.split(' ');
  const police = Promise.race([
    Promise.all([document.fonts.load(`650 80px ${POLICE}`), document.fonts.load(`450 20px ${POLICE}`)]),
    attendre(1500),
  ]);
  const arrivee = formes && initTuiles(gl, programme, formes).catch(() => null);
  const [soie, verre] = await Promise.all([programme(gl, VERT, SOIE), programme(gl, VERT, FRAG)]);
  if (!soie || !verre || signal.aborted) return null;
  const css = getComputedStyle(document.documentElement);
  const teinte = (k) => rgb(css.getPropertyValue(`--${k}`).trim());
  gl.useProgram(soie.p);
  ['c0', 'c1', 'c2'].forEach((k) => gl.uniform3fv(soie.u[k], teinte(k)));
  gl.uniform1f(soie.u.calme, 0.6);
  gl.useProgram(verre.p);
  gl.uniform3fv(verre.u.encre, teinte('encre'));
  gl.uniform1f(verre.u.clair, teinte('encre')[0] < 0.5 ? 1 : 0);
  ['A', 'B', 'S', 'P'].forEach((k, i) => gl.uniform1i(verre.u[k], i));
  const cS = cible(gl);
  const cP = cible(gl);
  const plein = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // le titre et le fond s'affichent tout de suite, les tuiles arrivent dès qu'elles sont prêtes
  let objet = !!formes;
  let tuiles = null;
  let pret = false;
  arrivee?.then((x) => {
    tuiles = x;
    if (x || signal.aborted) return;
    objet = false;
    if (pret) { W = 0; tailler(); }
  });

  await police;

  const diapos = [...section.querySelectorAll('.diapo')].map((d) => ({
    titre: d.querySelector('h1, h2').textContent,
    sous: d.querySelector('p')?.textContent || '',
    tex: gl.createTexture(),
  }));
  const N = diapos.length;
  const brouillon = document.createElement('canvas');
  let fige = false;
  let vide = false;
  let W = 0;
  let H = 0;
  // réglage trouvé sur la page précédente : une machine lente ne repart pas de zéro
  const racine = document.documentElement;
  const regime = (() => { try { return JSON.parse(sessionStorage.getItem('regime')); } catch { return null; } })() || {};
  let qualite = Math.min(devicePixelRatio || 1, 1.5, regime.qualite || 9, Math.max(0.75, Math.sqrt(2.3e6 / (innerWidth * innerHeight))));
  racine.classList.toggle('leger', !!regime.leger);
  // le personnage est dessiné plus grand que l'écran puis réduit : contours nets
  let finesse = regime.finesse || Math.max(1, 1.4 / qualite);
  function alleger() {
    if (finesse > 1) finesse = 1;
    else if (qualite > 1) qualite = Math.max(1, qualite * 0.8);
    else if (!racine.classList.contains('leger')) racine.classList.add('leger');
    else if (qualite > 0.5) qualite *= 0.8;
    else return;
    try { sessionStorage.setItem('regime', JSON.stringify({ qualite, finesse, leger: racine.classList.contains('leger') })); } catch { /* navigation privée */ }
    tailler();
  }

  function tailler() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * qualite);
    canvas.height = Math.round(h * qualite);
    cS.taille(canvas.width >> 1, canvas.height >> 1);
    cP.taille(objet ? Math.round(canvas.width * finesse) : 1, objet ? Math.round(canvas.height * finesse) : 1);
    fige = false;
    vide = false;
    if (w === W && h === H) return;
    W = w; H = h;
    for (const d of diapos) d.faite = false;
    peindre(diapos[0]);
  }
  // chaque titre est peint quand on en approche, pas tous au chargement
  function peindre(d) {
    if (!d.faite) {
      d.faite = true;
      gl.activeTexture(gl.TEXTURE0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      dessiner(brouillon, W, H, Math.min(devicePixelRatio || 1, 2), d.titre, d.sous, objet);
      gl.bindTexture(gl.TEXTURE_2D, d.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, brouillon);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
  }
  pret = true;
  tailler();
  const ro = new ResizeObserver(tailler);
  ro.observe(canvas);
  signal.addEventListener('abort', () => ro.disconnect());

  // pointeur : la lentille le suit avec du poids, la gouttelette traîne derrière
  let vise = null;
  let dernier = 0;
  addEventListener('pointermove', (e) => {
    vise = [(e.clientX * 2 - W) / H, (H - e.clientY * 2) / H];
    dernier = performance.now();
  }, { passive: true, signal });

  const M = [0.7, 0.3];
  const G = [0.9, 0.1];
  let r = 0;
  let avant = performance.now();
  let brut = avant;
  let lent = -30; // on laisse passer le chargement avant de juger la machine
  let lisseY = scrollY;
  let pair = 0;
  const ne = avant / 1000;

  function image(t) {
    if (signal.aborted) return;
    requestAnimationFrame(image);
    const ecart = t - brut;
    brut = t;
    if (document.hidden || !W) { avant = t; return; }
    // si la machine peine, on allège l'image plutôt que la fluidité
    lent = ecart > 23 && ecart < 400 ? lent + 1 : Math.max(Math.min(lent + 1, 0), lent - 0.5);
    if (lent > 16) { lent = -20; alleger(); }
    // la présentation passée, le fond se fige : plus rien à recalculer pendant la lecture
    const passee = scrollY - section.offsetTop > section.offsetHeight - H * 0.02;
    if (passee && fige) { avant = t; lisseY = scrollY; return; }
    if (t - avant < 12.4) return; // 75 images par seconde au plus, même sur un écran 240 Hz
    fige = passee;
    const dt = Math.min(0.25, (t - avant) / 1000);
    avant = t;

    const pas = H * 1.2;
    // la molette avance par crans : la scène les adoucit, la page défile normalement
    lisseY += (scrollY - lisseY) * (passee || Math.abs(scrollY - lisseY) > H * 3 ? 1 : 1 - Math.exp(-dt * 13));
    const y = lisseY - section.offsetTop;
    const s = Math.min(N - 1, Math.max(0, y / pas));
    const k = Math.min(N - 1, Math.floor(s));
    const f = s - k;
    const fin = section.offsetHeight - H;
    const decale = Math.max(0, y - fin) / H;
    const croit = doux(0.36, 0.96, f);
    const asp = W / H;
    const s0 = t / 1000;

    const errance = objet && asp < 0.95
      ? [Math.cos(s0 * 0.5) * asp * 0.75, 0.32 + Math.sin(s0 * 0.5) * 0.4]
      : objet ? [Math.cos(s0 * 0.4) * Math.min(asp * 0.72, 1), -0.56 + Math.sin(s0 * 0.8) * 0.08]
      : [Math.sin(s0 * 0.42) * asp * 0.55, Math.sin(s0 * 0.61 + 1) * 0.42];
    const but = vise && t - dernier < 3500 ? vise : errance;
    const v = 1 - Math.exp(-dt * (4.5 - croit * 3.5));
    M[0] += (but[0] - M[0]) * v;
    M[1] += (but[1] - M[1]) * v;
    const g = 1 - Math.exp(-dt * 2.2);
    G[0] += (M[0] + Math.cos(s0 * 0.9) * 0.42 - G[0]) * g;
    G[1] += (M[1] + Math.sin(s0 * 1.1) * 0.36 - G[1]) * g;

    const repos = (objet ? (asp < 0.95 ? 0.11 : 0.17) : asp < 0.8 ? 0.2 : 0.3) * doux(0, 0.2, k === 0 ? 1 : f) * (1 - doux(0.05, 0.5, decale));
    const tout = 2 * Math.hypot(asp, 1) + 0.4;
    r = repos + (tout - repos) * croit ** 1.7;

    document.documentElement.classList.toggle('debut', y < H * 0.12);
    gl.disable(gl.BLEND);
    // le fond bouge lentement : une image sur deux suffit
    if (pair++ % 2 === 0 || passee) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, cS.fb);
      gl.viewport(0, 0, cS.w, cS.h);
      gl.useProgram(soie.p);
      gl.uniform2f(soie.u.R, cS.w, cS.h);
      gl.uniform1f(soie.u.T, s0 + 20);
      plein();
    }
    if (objet) {
      if (tuiles?.aChauffer()) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, cP.fb);
        gl.viewport(0, 0, 8, 8);
        for (const [k1, f1] of [[0, 0.5], [1, 0], [1, 0.5]]) tuiles.dessiner({ k: k1, f: f1, s0, asp, decale: 0, h: 8, vise: null, dt: 0 });
        vide = false;
      }
      const rien = !tuiles || decale >= 1 || (k === 0 && f < 0.12);
      if (!rien || !vide) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, cP.fb);
        gl.viewport(0, 0, cP.w, cP.h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (!rien) tuiles.dessiner({ k, f, s0, asp, decale, h: cP.h, vise: vise && t - dernier < 3500 ? vise : null, dt });
      }
      vide = rien;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    peindre(diapos[k]);
    if (f > 0.01 || s0 - ne > 1) peindre(diapos[Math.min(N - 1, k + 1)]);
    gl.useProgram(verre.p);
    [diapos[k].tex, diapos[Math.min(N - 1, k + 1)].tex, cS.tex, cP.tex].forEach((x, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, x);
    });
    gl.activeTexture(gl.TEXTURE0);
    const u = verre.u;
    gl.uniform2f(u.R, canvas.width, canvas.height);
    gl.uniform2fv(u.M, M);
    gl.uniform2fv(u.G, G);
    gl.uniform1f(u.rM, r > 0.01 ? r : -1);
    gl.uniform1f(u.rG, repos > 0.02 ? repos * 0.36 : -1);
    gl.uniform1f(u.zoom, 0.8 + 0.2 * doux(0.2, 0.8, f));
    gl.uniform1f(u.passe, doux(0.24, 0.4, f));
    gl.uniform1f(u.decale, decale);
    gl.uniform1f(u.lisse, tuiles ? 1 : 0);
    gl.uniform1f(u.textes, decale < 1 ? 1 : 0);
    plein();
  }
  document.documentElement.classList.add('gl');
  requestAnimationFrame(image);

  return {
    // position de défilement où la diapo i est posée
    arret: (i) => section.offsetTop + Math.min(i, N - 1) * H * 1.2 + (i > 0 && i < N - 1 ? H * 0.13 : 0),
    courante: () => Math.min(N - 1, Math.max(0, Math.floor((scrollY - section.offsetTop + H * 0.1) / (H * 1.2)))),
    dansKeynote: () => scrollY < section.offsetTop + section.offsetHeight - H * 0.9,
    fin: () => section.offsetTop + section.offsetHeight,
    N,
  };
}
