// l'humeur de la tête : un grand sourire à l'arrivée, puis elle vit toute seule
export function creerHumeur(hasard = Math.random) {
  const mine = [0.25, 0, 0, 0];
  const regard = [0, 0];
  let sourcils = 0;
  let clin = 3.2; // prochain battement de paupières
  let scene = { nom: 'salut', debut: 1.3, duree: 2.8 };
  let suivante = 9;
  let rang = 0;
  let s = 0;
  const cloche = (x) => (x <= 0 || x >= 1 ? 0 : Math.min(1, Math.min(x, 1 - x) * 4.5));
  const doux = (x) => x * x * (3 - 2 * x);
  return {
    toucher() {
      scene = { nom: rang++ % 2 ? 'clin' : 'rire', debut: s, duree: rang % 2 ? 1.9 : 1.6 };
      suivante = s + 7;
    },
    avance({ s: maintenant, dt, cap, proche }) {
      s = maintenant;
      if (s > suivante) {
        scene = { nom: ['clin', 'salut', 'curieux'][Math.floor(hasard() * 3)], debut: s, duree: 2.2 };
        suivante = s + 7 + hasard() * 5;
      }
      const x = (s - scene.debut) / scene.duree;
      const e = doux(cloche(x));
      const nom = scene.nom;
      const but = [
        Math.max(0.8 + 0.1 * Math.sin(s * 0.7), proche ? 1 : 0, e * (nom === 'curieux' ? 0.5 : 1)),
        Math.max(proche ? 0.7 : 0.3 + 0.08 * Math.sin(s * 0.7 + 1), e * { salut: 0.85, rire: 1, clin: 0.35, curieux: 0 }[nom]),
      ];
      if (nom === 'rire') but[1] *= 0.8 + 0.2 * Math.sin(s * 17);
      const v = 1 - Math.exp(-dt * 9);
      mine[0] += (but[0] - mine[0]) * v;
      mine[1] += (but[1] - mine[1]) * v;
      // battement : fermeture vive, ouverture plus lente
      if (s > clin + 0.24) { clin = s + (hasard() < 0.18 ? 0.12 : 2 + hasard() * 3); }
      const c = s - clin;
      const bat = c < 0 ? 0 : c < 0.08 ? c / 0.08 : Math.max(0, 1 - (c - 0.08) / 0.16);
      const oeil = nom === 'clin' ? doux(Math.min(1, cloche(x) * 1.4)) : 0;
      const plisse = nom === 'rire' ? e * 0.14 : mine[1] * 0.04;
      mine[2] = Math.max(bat, plisse);
      mine[3] = Math.max(bat, plisse, oeil);
      const leve = Math.max(e * { salut: 1, rire: 0.6, clin: 0.35, curieux: 1 }[nom], proche ? 0.5 : 0);
      sourcils += (leve - sourcils) * v;
      const w = 1 - Math.exp(-dt * 12);
      regard[0] += (Math.max(-1, Math.min(1, cap[0] * 2.1)) - regard[0]) * w;
      regard[1] += (Math.max(-1, Math.min(1, -cap[1] * 4)) - regard[1]) * w;
      return {
        mine, regard, sourcils,
        penche: Math.sin(s * 0.63) * 0.018 + e * { salut: 0.05, rire: -0.03, clin: -0.07, curieux: 0.08 }[nom],
        hoche: nom === 'rire' ? Math.sin(s * 17) * 0.022 * e : nom === 'salut' ? Math.sin(x * 9.4) * 0.05 * e : 0,
      };
    },
  };
}
