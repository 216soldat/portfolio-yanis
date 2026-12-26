// Prépare les volumes en arrière-plan, pour ne jamais figer la page.
import { modeler } from './formes3d.js';
import { assembler } from './robot.js';

export function fabriquer({ nom }) {
  if (nom === 'robot') return assembler();
  const { sommets, faces } = modeler(nom);
  return { sommets, faces };
}

if (typeof WorkerGlobalScope !== 'undefined') {
  onmessage = ({ data }) => {
    const r = fabriquer(data);
    postMessage({ id: data.id, r }, Object.values(r).filter((x) => x?.buffer).map((x) => x.buffer));
  };
}
