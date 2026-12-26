import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildPages, PAGES, keysOf } from '../scripts/pages.mjs';

const fr = JSON.parse(readFileSync('site/content/fr.json', 'utf8'));
const en = JSON.parse(readFileSync('site/content/en.json', 'utf8'));

test('fr and en have exactly the same keys', () => {
  assert.deepEqual(keysOf(fr).sort(), keysOf(en).sort());
});

test('slide counts match between languages', () => {
  for (const p of PAGES) {
    assert.equal(fr.pages[p].diapos.length, en.pages[p].diapos.length, p);
  }
});

test('generates 12 pages plus root index', () => {
  const out = mkdtempSync(join(tmpdir(), 'pf-'));
  const files = buildPages(out);
  assert.equal(files.length, 13);
  for (const lang of ['fr', 'en']) {
    for (const p of PAGES) {
      const f = join(out, lang, p === 'accueil' ? '' : p, 'index.html');
      assert.ok(existsSync(f), f);
    }
  }
  assert.ok(existsSync(join(out, 'index.html')));
});

test('each page links to its other-language twin and has no raw key', () => {
  const out = mkdtempSync(join(tmpdir(), 'pf-'));
  buildPages(out);
  const html = readFileSync(join(out, 'en', 'signer', 'index.html'), 'utf8');
  assert.match(html, /href="\/fr\/signer\/"/);
  assert.match(html, /<html lang="en"/);
  assert.doesNotMatch(html, /\{\{|undefined/);
});

test('no invented figures: only allowed numbers appear in copy', () => {
  const text = JSON.stringify([fr.pages, en.pages]);
  const nums = (text.match(/\b\d+\b/g) || []).map(Number);
  const allowed = new Set([0, 1, 2, 3, 4, 5, 6, 7, 30, 69, 1080, 2023, 2026, 2027]); // chiffres validés (CV)
  for (const n of nums) assert.ok(allowed.has(n), `chiffre non validé : ${n}`);
});

test('le portfolio ne vise aucune entreprise en particulier', () => {
  assert.doesNotMatch(JSON.stringify([fr, en]), /revolut|acquiring/i);
});

test("les boutons « m'écrire » mènent au formulaire, relié à l'hébergement", () => {
  const out = mkdtempSync(join(tmpdir(), 'pf-'));
  buildPages(out);
  const lire = (...p) => readFileSync(join(out, ...p, 'index.html'), 'utf8');
  assert.match(lire('fr'), /href="\/fr\/contact\/#ecrire"/);
  for (const l of ['fr', 'en']) {
    const h = lire(l, 'contact');
    assert.match(h, /id="ecrire"/);
    assert.match(h, /action="https:\/\/www\.yanisbouchouka\.com\/contact\.php"/);
    assert.match(h, /mailto:contact@yanisbouchouka\.com/);
  }
  assert.ok(existsSync('site/public/contact.php'));
});

test('noms de clients et mentions retirés par Yanis', () => {
  assert.doesNotMatch(JSON.stringify([fr, en]), /belhote|m[ée]tisse|paris|car.?s? ?wash/i);
});
