import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerHumeur } from '../site/src/tuiles.js';

test('la tête sourit toujours, cligne des yeux et rit quand on clique', () => {
  const h = creerHumeur();
  let clignements = 0;
  let ferme = false;
  let ouvert = 0;
  for (let i = 0; i < 60 * 40; i++) {
    const s = i / 60;
    if (i === 1200) h.toucher();
    const m = h.avance({ s, dt: 1 / 60, cap: [0.3, 0], proche: false });
    for (const v of [...m.mine, ...m.regard, m.sourcils, m.penche, m.hoche]) assert.ok(Number.isFinite(v) && Math.abs(v) <= 1.0001, `${v} à ${s}`);
    if (s > 2) assert.ok(m.mine[0] > 0.5, `ne sourit plus à ${s}`);
    if (i > 1200 && i < 1290) ouvert = Math.max(ouvert, m.mine[1]);
    if (m.mine[2] > 0.8 && !ferme) clignements++;
    ferme = m.mine[2] > 0.8;
  }
  assert.ok(clignements >= 6, `${clignements} clignements`);
  assert.ok(ouvert > 0.7, `rire trop timide : ${ouvert}`);
});
