// Lance contact.php pour de vrai, avec un faux facteur qui écrit les mails dans un fichier (PHP requis, présent chez GitHub).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const php = spawnSync('php', ['-v']).status === 0;
const SITE = 'https://www.yanisbouchouka.com';

test('contact.php envoie le message, refuse le reste', { skip: !php && 'PHP absent' }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'mail-'));
  const boite = join(d, 'mail');
  const serveur = spawn('php', ['-d', `sendmail_path=tee -a ${boite}`, '-d', `sys_temp_dir=${d}`, '-S', '127.0.0.1:8123', '-t', resolve('site/public')], { stdio: 'ignore' });
  const poster = (champs, entetes = {}) => fetch('http://127.0.0.1:8123/contact.php', { method: 'POST', redirect: 'manual', body: new URLSearchParams(champs), headers: { Accept: 'application/json', Origin: SITE, ...entetes } });
  const bon = { nom: 'Élodie Test', email: 'elodie@exemple.fr', message: 'Bonjour,\nça marche ? été', langue: 'en' };
  try {
    for (let i = 0; i < 50; i++) { try { await fetch('http://127.0.0.1:8123/favicon.svg'); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
    assert.equal((await poster({ ...bon, email: 'faux' })).status, 422);
    assert.equal((await poster({ ...bon, email: 'a@b.fr\nBcc: x@y.fr' })).status, 422);
    assert.equal((await poster({ ...bon, message: ' ' })).status, 422);
    assert.equal((await poster(bon, { Origin: 'https://ailleurs.fr' })).status, 403);
    assert.equal((await poster({ ...bon, site: 'spam' })).status, 200);
    assert.ok(!existsSync(boite), 'aucun mail ne doit partir jusque-là');

    const r = await poster({ ...bon, nom: 'Élodie Test\nBcc: x@y.fr' });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('access-control-allow-origin'), SITE);
    assert.deepEqual(await r.json(), { etat: 'envoye' });
    const mail = readFileSync(boite, 'utf8').replace(/\r/g, '');
    const coupe = mail.indexOf('\n\n');
    assert.match(mail, /^To: contact@yanisbouchouka\.com$/m);
    assert.match(mail, /^To: yanisbouchouka03@gmail\.com$/m);
    assert.match(mail, /^Reply-To: <elodie@exemple\.fr>$/m);
    assert.doesNotMatch(mail.slice(0, coupe), /^Bcc/mi);
    const corps = Buffer.from(mail.slice(coupe).split('\nTo: ')[0], 'base64').toString();
    assert.match(corps, /Bonjour,\nça marche \? été/);

    const sansScript = await poster(bon, { Accept: 'text/html' });
    assert.equal(sansScript.status, 303);
    assert.equal(sansScript.headers.get('location'), '/en/contact/?message=envoye#ecrire');
    for (let i = 0; i < 3; i++) assert.equal((await poster(bon)).status, 200);
    assert.equal((await poster(bon)).status, 429);
  } finally { serveur.kill(); }
});
