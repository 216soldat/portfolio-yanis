// Demande un volume à l'ouvrier ; s'il ne répond pas, la page le fabrique elle-même.
let ouvrier = null;
let numero = 0;
const attentes = new Map();
const surPlace = (d) => import('./ouvrier.js').then((m) => m.fabriquer(d));
const abandonner = () => { ouvrier = false; for (const { d, ok } of attentes.values()) ok(surPlace(d)); attentes.clear(); };

export function demander(d) {
  if (ouvrier === null) {
    try {
      ouvrier = new Worker(new URL('./ouvrier.js', import.meta.url), { type: 'module' });
      ouvrier.onmessage = ({ data }) => { attentes.get(data.id)?.ok(data.r); attentes.delete(data.id); };
      ouvrier.onerror = abandonner;
    } catch { ouvrier = false; }
  }
  if (!ouvrier) return surPlace(d);
  return new Promise((ok) => { const id = ++numero; attentes.set(id, { d, ok }); ouvrier.postMessage({ ...d, id }); });
}
