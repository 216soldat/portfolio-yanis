// Morceaux de calcul partagés par les objets et le guide : rotation, lumière, apparition.
export const PIVOTE = `
vec3 tourne(vec3 v) {
  float cy = cos(tour.x), sy = sin(tour.x), cx = cos(tour.y), sx = sin(tour.y), cz = cos(tour.z), sz = sin(tour.z);
  v = vec3(v.x * cy + v.z * sy, v.y, v.z * cy - v.x * sy);
  v = vec3(v.x, v.y * cx - v.z * sx, v.z * cx + v.y * sx);
  return vec3(v.x * cz - v.y * sz, v.y * cz + v.x * sz, v.z);
}
vec3 pivote(vec3 v) { v = tourne(v + vec3(0., .5, 0.)); return v - vec3(0., .5, 0.); }
`;

export const LUMIERE = `
precision highp float;
uniform float vu, cube;
varying vec2 ici;
varying vec3 repos, normale;
float hasard(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
// cube = 1 : la surface se défait ou se forme par petits carreaux, bord d'énergie bleue ;
// cube = 0 : elle se dévoile d'un trait net
float apparait() {
  float h = hasard(floor(repos * 84. + 200.));
  float a = vu * 1.35 - (h * .3 * cube + (repos.y + 1.02) * .5);
  if (a < 0.) discard;
  return (1. - smoothstep(0., mix(.05, .13, cube), a)) * step(vu, .999) * mix(.6, 1., cube);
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
