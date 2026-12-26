// Lit un fichier compressé en gzip ; un deuxième essai si le réseau flanche.
export async function octets(adresse) {
  const lire = async () => { const r = await fetch(adresse); if (!r.ok) throw new Error(adresse); return r.arrayBuffer(); };
  const o = new Uint8Array(await lire().catch(() => new Promise((ok) => setTimeout(ok, 800)).then(lire)));
  // certains serveurs décompressent déjà le fichier
  if (o[0] !== 0x1f || o[1] !== 0x8b) return o;
  return new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
