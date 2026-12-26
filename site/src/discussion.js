// La discussion avec le robot : une question écrite, une réponse préparée. Chargée au premier clic.
import { chercher } from './questions.js';
import fr from '../content/questions-fr.json';
import en from '../content/questions-en.json';
import ar from '../content/questions-ar.json';

const el = (nom, classe, texte) => {
  const n = document.createElement(nom);
  if (classe) n.className = classe;
  if (texte) n.textContent = texte;
  return n;
};

export function initDiscussion({ cv, bouton, geste }) {
  const T = { fr, en, ar };
  const ici = T[document.documentElement.lang] ? document.documentElement.lang : 'fr';
  const t = T[ici];
  const vues = new Set();

  const boite = el('section', 'discussion');
  boite.setAttribute('role', 'dialog');
  boite.setAttribute('aria-label', t.titre);
  boite.hidden = true;
  const tete = el('header');
  const fermer = el('button', 'discussion-fermer', '×');
  fermer.type = 'button';
  fermer.setAttribute('aria-label', t.fermer);
  tete.append(el('b', '', t.titre), fermer);
  const fil = el('div', 'discussion-fil');
  fil.setAttribute('role', 'log');
  fil.setAttribute('aria-live', 'polite');
  const idees = el('div', 'discussion-idees');
  const forme = el('form');
  const champ = el('input');
  Object.assign(champ, { type: 'text', placeholder: t.champ, maxLength: 200, autocomplete: 'off', enterKeyHint: 'send' });
  champ.setAttribute('aria-label', t.champ);
  const envoyer = el('button', '', '↑');
  envoyer.type = 'submit';
  envoyer.setAttribute('aria-label', t.envoyer);
  forme.append(champ, envoyer);
  boite.append(tete, fil, idees, forme, el('small', '', t.note));
  document.body.append(boite);

  const bas = () => { fil.scrollTop = fil.scrollHeight; };
  function lien(langue, nom, question) {
    const l = T[langue];
    const a = el('a', 'discussion-lien');
    if (nom === 'mail') {
      a.textContent = l.mail;
      a.href = `/${ici}/contact/#ecrire`;
      a.addEventListener('click', () => {
        try { if (question) sessionStorage.setItem('question', question); } catch { /* navigation privée */ }
        if (a.pathname === location.pathname) basculer(false);
      });
    } else if (nom === 'cv') {
      a.textContent = l.cv;
      a.href = cv;
      a.download = '';
    } else {
      a.textContent = l.page;
      a.href = `/${ici}/${nom === 'accueil' ? '' : `${nom}/`}`;
      if (a.pathname === location.pathname) return null;
    }
    return a;
  }
  function bulle(qui, texte, suite) {
    const b = el('div', `dit ${qui}`, qui === 'moi' ? texte : '');
    if (qui === 'lui') {
      texte.split(' ').forEach((m, i) => {
        const s = el('span', 'frais', m);
        s.style.animationDelay = `${i * 28}ms`;
        b.append(i ? ' ' : '', s);
      });
    }
    b.dir = /[؀-ۿ]/.test(texte) ? 'rtl' : 'ltr';
    if (suite) b.append(suite);
    fil.append(b);
    bas();
    return b;
  }
  function proposer(noms) {
    idees.replaceChildren(...noms.map((n) => {
      const e = t.entrees.find((x) => x.nom === n);
      const b = el('button', '', e.q);
      b.type = 'button';
      b.addEventListener('click', () => demander(e.q));
      return b;
    }));
  }
  const suivantes = () => {
    const ordre = [...t.premieres, 'aide', 'ia', 'projets', 'parcours', 'dispo', 'outils', 'langues', 'agence', 'equipe', 'loisirs', 'robot'];
    return ordre.filter((n) => !vues.has(n)).slice(0, 3);
  };

  let occupe = 0;
  function demander(question) {
    question = question.trim();
    if (!question) return;
    bulle('moi', question);
    champ.value = '';
    clearTimeout(occupe);
    fil.querySelector('.pense')?.remove();
    const pense = el('div', 'dit lui pense');
    pense.append(el('i'), el('i'), el('i'));
    fil.append(pense);
    bas();
    geste('cherche');
    // la langue du visiteur, même s'il est sur l'autre version
    let langue = /[؀-ۿ]/.test(question) ? 'ar' : ici;
    let trouve = chercher(question, T[langue].entrees);
    for (const l of Object.keys(T)) {
      const b = l !== langue && chercher(question, T[l].entrees);
      if (b && b.score > (trouve?.score ?? 0) + 0.5) { langue = l; trouve = b; }
    }
    occupe = setTimeout(() => {
      pense.remove();
      if (!trouve) bulle('lui', T[langue].inconnu, lien(langue, 'mail', question));
      else {
        vues.add(trouve.entree.nom);
        bulle('lui', trouve.entree.r, trouve.entree.lien ? lien(langue, trouve.entree.lien) : null);
      }
      proposer(suivantes());
      bas();
      geste('repond');
    }, 550);
  }
  forme.addEventListener('submit', (e) => { e.preventDefault(); demander(champ.value); });

  // sur téléphone, le panneau reste au-dessus du clavier
  const vv = window.visualViewport;
  const caler = () => {
    if (!vv) return;
    boite.style.setProperty('--clavier', `${Math.max(0, innerHeight - vv.height - vv.offsetTop).toFixed(0)}px`);
    boite.style.setProperty('--vu', `${vv.height.toFixed(0)}px`);
    bas();
  };
  vv?.addEventListener('resize', caler);
  vv?.addEventListener('scroll', caler);

  function basculer(oui) {
    boite.hidden = !oui;
    bouton.setAttribute('aria-expanded', oui);
    document.documentElement.classList.toggle('discute', oui);
    if (oui) {
      caler();
      geste('repond');
      if (matchMedia('(hover: hover)').matches) champ.focus({ preventScroll: true });
    } else if (boite.contains(document.activeElement) || document.activeElement === document.body) bouton.focus({ preventScroll: true });
  }
  fermer.addEventListener('click', () => basculer(false));
  boite.addEventListener('keydown', (e) => { if (e.key === 'Escape') basculer(false); });
  bulle('lui', t.accueil);
  proposer(t.premieres);
  return {
    basculer: () => basculer(boite.hidden),
    // où le robot doit se tenir : posé derrière le panneau sur téléphone
    cadre: () => (boite.hidden ? null : boite.getBoundingClientRect()),
  };
}
