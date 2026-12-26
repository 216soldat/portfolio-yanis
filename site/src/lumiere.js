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
uniform vec2 coupe;
varying vec2 ici;
varying vec3 repos, normale;
// coupe : hauteur du laser, et côté gardé (0 : objet entier)
float apparait() {
  float d = (repos.y - coupe.x) * coupe.y;
  if (d < 0.) discard;
  return (1. - smoothstep(0., .11, d)) * abs(coupe.y);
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
  c += vec3(1.9, .16, .24) * energie;
  c *= 1.06;
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  return pow(clamp(c, 0., 1.), vec3(1. / 2.2));
}
`;
