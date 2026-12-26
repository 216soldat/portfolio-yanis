import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rgb } from '../site/src/couleur.js';

test('une couleur courte donne la même teinte que la longue', () => {
  assert.deepEqual(rgb('#fff'), [1, 1, 1]);
  assert.deepEqual(rgb('#ffffff'), [1, 1, 1]);
  assert.deepEqual(rgb(' #0c3 '), rgb('#00cc33'));
});
