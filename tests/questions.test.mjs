import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chercher } from '../site/src/questions.js';

const lire = (l) => JSON.parse(readFileSync(`site/content/questions-${l}.json`, 'utf8'));
const T = { fr: lire('fr'), en: lire('en') };
const CAS = {
  fr: {
    "Bonjour, c'est quoi son expérience ?": 'parcours', 'pourquoi je devrais le recruter': 'pourquoi', 'il parle arabe ?': 'langues', 'cb il coute': 'prix',
    'combien il coûte': 'prix', 'son numéro de téléphone svp': 'contact', 'est-ce qu\'il est dispo en janvier ?': 'dispo', 'quand est-il disponible': 'dispo',
    'il a fait quelles études': 'formation', 'quel est son chiffre d\'affaires ?': 'resultats', 'Il a un lien avec la Tunisie ?': 'tunisie', 'il a une certifcation ?': 'ia',
    'est-ce qu\'il connaît l\'IA': 'ia', 'tu es une ia ?': 'robot', 'qui es-tu ?': 'robot', 'qui est Yanis ?': 'qui', 'je peux voir son CV': 'cv', 'il habite où': 'lieu',
    'il sait gérer une équipe ?': 'equipe', 'combien de talents ?': 'talents', 'il maîtrise hubspot ?': 'outils', 'montre-moi ses projets': 'projets', 'salut': 'bonjour', 'merci !': 'merci',
    'il peut m\'aider ?': 'aide', 'quel est son salaire': 'prix', 'ses défauts': 'defaut', 'il cherche un CDI ?': 'contrat', 'il fait du sport ?': 'loisirs', 'comment il vend': 'vente',
  },
  en: {
    'why should I hire him?': 'pourquoi', 'does he speak arabic': 'langues', 'how much does he cost?': 'prix', 'who are you?': 'robot', 'who is yanis': 'qui', 'where does he live?': 'lieu',
    'is he available?': 'dispo', 'can I call him?': 'contact', 'what about tunisia': 'tunisie', 'is he certified in AI?': 'ia', 'what did he study': 'formation', 'can he help me?': 'aide', 'hi': 'bonjour',
  },
};
for (const l of ['fr', 'en']) {
  test(`le robot comprend les questions courantes (${l})`, () => {
    const faux = Object.entries(CAS[l]).filter(([q, n]) => chercher(q, T[l].entrees)?.entree.nom !== n).map(([q, n]) => `${q} → ${chercher(q, T[l].entrees)?.entree.nom} au lieu de ${n}`);
    assert.deepEqual(faux, []);
  });
  test(`chaque question proposée trouve sa propre réponse (${l})`, () => {
    for (const e of T[l].entrees) if (e.q) assert.equal(chercher(e.q, T[l].entrees)?.entree.nom, e.nom, e.q);
    for (const n of T[l].premieres) assert.ok(T[l].entrees.find((e) => e.nom === n)?.q);
  });
  test(`hors sujet, il n'invente pas (${l})`, () => {
    for (const q of ['quelle est la capitale du Japon', 'azerty qsdf', 'recette de crêpes', 'weather tomorrow', '???']) assert.equal(chercher(q, T[l].entrees), null, q);
  });
}
test('mêmes réponses dans les deux langues, sans rien de confidentiel', () => {
  assert.deepEqual(T.fr.entrees.map((e) => [e.nom, e.lien]), T.en.entrees.map((e) => [e.nom, e.lien]));
  assert.doesNotMatch(JSON.stringify(T), /belhote|m[ée]tisse|paris|wash|revolut|twitch|soldat|\+33|06 ?68/i);
});
