// Le robot en morceaux articulés, réunis dans un seul volume.
import { modeler, OCTETS } from './formes3d.js';

// morceaux : pièce, articulation, position au repos
export const CORPS = [
  ['robotCorps', [0, 0, 0]],
  ['robotTete', [0, 0.02, 0]],
  ['robotBras', [-0.33, -0.10, 0]],
  ['robotBras', [0.33, -0.10, 0]],
  ['robotPied', [-0.15, -0.72, 0]],
  ['robotPied', [0.15, -0.72, 0]],
];

export function assembler() {
  const pieces = CORPS.map(([nom]) => modeler(nom));
  const n = pieces.reduce((s, p) => s + p.n, 0);
  const sommets = new Uint8Array(n * OCTETS);
  const faces = new Uint16Array(pieces.reduce((s, p) => s + p.faces.length, 0));
  let v = 0;
  let q = 0;
  pieces.forEach((p, os) => {
    sommets.set(p.sommets, v * OCTETS);
    const l = new Int16Array(sommets.buffer);
    for (let i = 0; i < p.n; i++) l[(v + i) * 8 + 3] = os * 1000;
    for (const f of p.faces) faces[q++] = f + v;
    v += p.n;
  });
  return { sommets, faces, n };
}
