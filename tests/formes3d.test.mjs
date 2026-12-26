import test from 'node:test';
import assert from 'node:assert/strict';
import { modeler, OCTETS } from '../site/src/formes3d.js';

for (const nom of ['magasin', 'agence', 'talents', 'terminal', 'boitier', 'ecran', 'coche', 'robotCorps', 'robotTete', 'robotBras', 'robotPied']) {
  test(`objet 3D ${nom} : complet et bien orienté`, () => {
    const m = modeler(nom);
    assert.ok(m.n < 65536 && m.faces.length % 3 === 0);
    assert.ok(m.faces.every((i) => i < m.n));
    const p = new Int16Array(m.sommets.buffer);
    const s = new Int8Array(m.sommets.buffer);
    for (let i = 0; i < m.n; i++) {
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(p[i * 8 + k]) < 24000, 'trop grand');
      assert.ok(Math.abs(Math.hypot(s[i * OCTETS + 8], s[i * OCTETS + 9], s[i * OCTETS + 10]) - 127) < 3, 'orientation');
    }
  });
}
