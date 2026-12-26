// Dessine les objets modelés de formes3d.js : surfaces nettes, ombres portées, reflets.
import { leger } from './cadence.js';
import { LUMIERE, PIVOTE } from './lumiere.js';

// l'ombre est calculée une seule fois par objet, depuis la lumière principale
const OMBRE = `
vec3 versLumiere(vec3 p) { vec3 l = normalize(vec3(-.53, .53, .66)); vec3 x = normalize(cross(vec3(0., 1., 0.), l)), y = cross(l, x); return vec3(dot(p, x), dot(p, y), dot(p, l)) / 1.75; }
`;
const VS_OMBRE = `
attribute vec4 a;
varying float z;
${OMBRE}
void main() { vec3 q = versLumiere(a.xyz * 1.63835); z = q.z * .5 + .5; gl_Position = vec4(q.xy, -q.z, 1.); }`;
const FS_OMBRE = `
precision highp float;
varying float z;
void main() { float v = floor(clamp(z, 0., 1.) * 65535. + .5), h = floor(v / 256.); gl_FragColor = vec4(h / 255., (v - h * 256.) / 255., 0., 1.); }`;

const VS = `
attribute vec4 a, n, t;
varying vec2 ici;
varying vec3 repos, normale, propre, k;
varying float brille, lueur;
uniform vec2 centre;
uniform vec3 tour;
uniform float T, asp, ech;
${PIVOTE}
void main() {
  repos = a.xyz * 1.63835;
  propre = n.xyz;
  normale = tourne(n.xyz);
  brille = n.w; k = t.rgb; lueur = t.w;
  vec3 o = pivote(repos);
  o.xy *= 1. / (1. - o.z * .16);
  ici = o.xy * ech + centre;
  ici.y += sin(T * .9) * .006;
  gl_Position = vec4(ici.x / asp, ici.y, clamp(-o.z * .3, -.95, .95), 1.);
}`;

const FS = `
${LUMIERE}
varying vec3 propre, k;
varying float brille, lueur;
uniform sampler2D ombre;
uniform float fin;
${OMBRE}
float eclaire(vec3 p, vec3 n) {
  vec3 q = versLumiere(p + n * .022) * .5 + .5;
  if (fin < .5) { vec3 e = texture2D(ombre, q.xy).rgb; return step(floor(e.r * 255. + .5) / 256. + floor(e.g * 255. + .5) / 65536., q.z + .006); }
  float s = 0.;
  for (float i = -1.; i < 2.; i++) for (float j = -1.; j < 2.; j++) {
    vec3 e = texture2D(ombre, q.xy + vec2(i, j) * .0036).rgb;
    s += step(floor(e.r * 255. + .5) / 256. + floor(e.g * 255. + .5) / 65536., q.z + .003);
  }
  return s / 9.;
}
void main() {
  float energie = apparait();
  vec3 n = normalize(normale), L = normalize(CLE), V = normalize(vec3(-ici * .28, 1.));
  vec3 alb = pow(k, vec3(2.35));
  float jour = smoothstep(-.05, .95, dot(n, L)) * eclaire(repos, normalize(propre));
  vec3 c = alb * (jour * vec3(1.22, 1.13, 1.02) + ambiance(n) * 1.6 + lueur * .62);
  // reflets : un ciel clair en haut, une grande boîte à lumière à gauche
  vec3 r = reflect(-V, n);
  float fr = .045 + .75 * pow(1. - max(dot(n, V), 0.), 4.);
  vec3 env = mix(vec3(.10, .14, .24), vec3(.75, .88, 1.1), smoothstep(-.3, .9, r.y));
  c += env * fr * (.2 + brille) * .55;
  c += smoothstep(.86, .97, dot(r, L)) * brille * .13 * (.3 + .7 * jour);
  c += contre(n) * .13;
  gl_FragColor = vec4(rendu(c, energie), 1.);
}`;

export async function initObjets(gl, programme) {
  const COTE = leger() ? 512 : 1024;
  const [net, noir] = await Promise.all([programme(gl, VS, FS), programme(gl, VS_OMBRE, FS_OMBRE)]);
  if (!net || !noir) return null;
  const faits = new Map();
  const lier = (pr, tampon) => {
    gl.useProgram(pr.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    pr.lieux ??= ['a', 'n', 't'].map((k) => gl.getAttribLocation(pr.p, k));
    [['SHORT', 0], ['BYTE', 8], ['UNSIGNED_BYTE', 12]].forEach(([type, ou], i) => {
      if (pr.lieux[i] < 0) return;
      gl.enableVertexAttribArray(pr.lieux[i]);
      gl.vertexAttribPointer(pr.lieux[i], 4, gl[type], true, 16, ou);
    });
  };
  const ranger = (pr) => pr.lieux.forEach((l) => l > 0 && gl.disableVertexAttribArray(l));
  return {
    pret: (num) => faits.has(num),
    ajouter(num, { sommets, faces }) {
      const o = { v: gl.createBuffer(), i: gl.createBuffer(), n: faces.length, tex: gl.createTexture() };
      gl.bindBuffer(gl.ARRAY_BUFFER, o.v);
      gl.bufferData(gl.ARRAY_BUFFER, sommets, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.i);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, o.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, COTE, COTE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[v]);
      const avant = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      const vue = gl.getParameter(gl.VIEWPORT);
      const fb = gl.createFramebuffer();
      const prof = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, prof);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, COTE, COTE);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, prof);
      gl.viewport(0, 0, COTE, COTE);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      // seules les faces arrière portent l'ombre : pas de rayures sur les faces éclairées
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      gl.disable(gl.DITHER);
      lier(noir, o.v);
      gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_SHORT, 0);
      ranger(noir);
      gl.enable(gl.DITHER);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, avant);
      gl.viewport(...vue);
      gl.deleteFramebuffer(fb);
      gl.deleteRenderbuffer(prof);
      gl.activeTexture(gl.TEXTURE0);
      faits.set(num, o);
    },
    dessiner(num, e) {
      const o = faits.get(num);
      if (!o) return;
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      lier(net, o.v);
      const u = net.u;
      gl.uniform2f(u.centre, ...e.centre);
      gl.uniform3f(u.tour, ...e.tour);
      for (const k of ['T', 'asp', 'ech', 'fin']) gl.uniform1f(u[k], e[k]);
      gl.uniform2f(u.coupe, ...e.coupe);
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D, o.tex);
      gl.uniform1i(u.ombre, 6);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.i);
      gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_SHORT, 0);
      ranger(net);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.DEPTH_TEST);
    },
  };
}
