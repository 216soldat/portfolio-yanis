import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poser } from '../site/src/guide.js';
import { assembler, CORPS } from '../site/src/robot.js';
import { fabriquer } from '../site/src/ouvrier.js';

test('le guide est complet et chaque sommet suit une articulation', () => {
  const { sommets, faces, n } = assembler();
  assert.ok(n < 65536 && faces.every((i) => i < n));
  const p = new Int16Array(sommets.buffer);
  const vus = new Set();
  for (let i = 0; i < n; i++) vus.add(p[i * 8 + 3] / 1000);
  assert.deepEqual([...vus].sort(), CORPS.map((_, i) => i));
});

test('le guide cligne des yeux et ses gestes restent mesurés', () => {
  let ferme = 0;
  for (let i = 0; i < 60 * 30; i++) {
    const s = i / 60;
    for (const nom of ['salut', 'saute', 'montre']) {
      const p = poser(s, { geste: { nom, debut: 2, duree: 2 }, marche: i % 2, sens: 1, cap: [1, -1], rythme: 0.5 });
      for (const v of Object.values(p).flat()) assert.ok(Number.isFinite(v) && Math.abs(v) < 3.2, `${v}`);
      if (p.mine[0] < 0.2) ferme++;
    }
  }
  assert.ok(ferme > 10);
});

test("l'ouvrier rend un volume et ses tuiles", () => {
  const m = fabriquer({ nom: 'terminal', tuiles: 3000 });
  assert.ok(m.sommets.length && m.faces.length);
  assert.equal(m.tuiles.length, 3000 * 4);
});
