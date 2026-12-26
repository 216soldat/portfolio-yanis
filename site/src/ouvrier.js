// Prépare les volumes en arrière-plan, pour ne jamais figer la page.
import { eparpiller, modeler, OCTETS, PAS } from './formes3d.js';
import { assembler } from './robot.js';

// de gauche à droite, avec un peu de désordre : le vol reste lisible
function ranger(l) {
  const n = l.length / OCTETS;
  const p = new Int16Array(l.buffer);
  const cle = new Float64Array(n);
  // position et numéro de la tuile dans un même nombre : le tri natif suffit
  for (let i = 0; i < n; i++) cle[i] = Math.floor(p[i * 8] + 40000 + (Math.random() - 0.5) * 0.35 * PAS) * 131072 + i;
  cle.sort();
  const source = new Uint32Array(l.buffer);
  const sortie = new Uint32Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) sortie[i * 4 + k] = source[(cle[i] % 131072) * 4 + k];
  return sortie;
}

export function fabriquer({ nom, tuiles }) {
  if (nom === 'robot') return assembler();
  const { sommets, faces } = modeler(nom);
  return { sommets, faces, tuiles: ranger(eparpiller({ sommets, faces }, tuiles)) };
}

if (typeof WorkerGlobalScope !== 'undefined') {
  onmessage = ({ data }) => {
    const r = fabriquer(data);
    postMessage({ id: data.id, r }, Object.values(r).filter((x) => x?.buffer).map((x) => x.buffer));
  };
}
