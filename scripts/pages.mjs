// Génère les 18 pages (fr/en/ar) + l'index racine à partir de site/content/*.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const PAGES = ['accueil', 'terrain', 'batir', 'signer', 'livrer', 'contact'];
export const LANGS = ['fr', 'en', 'ar'];
const NOMS = { fr: ['FR', 'Français'], en: ['EN', 'English'], ar: ['عربي', 'العربية'] };

const lire = (f) => JSON.parse(readFileSync(join(ROOT, 'site/content', f), 'utf8'));

export function keysOf(obj, prefix = '') {
  if (Array.isArray(obj)) return [prefix + '[]'];
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([k, v]) => keysOf(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const url = (lang, page) => `/${lang}/${page === 'accueil' ? '' : page + '/'}`;

const PROJETS = ['carthago', 'expertises', 'film', 'film-vertical'];

// aperçu affiché quand le lien est envoyé (WhatsApp, LinkedIn, mail) ; l'adresse vient de profil.json
const apercu = (t, profil, lang, chemin, titre) => `<meta name="description" content="${esc(t.meta.description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(titre)}">
<meta property="og:description" content="${esc(t.meta.description)}">
<meta property="og:url" content="${esc(profil.site + chemin)}">
<meta property="og:image" content="${esc(profil.site)}/img/partage-${lang}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`;

function liens(t, lang, profil) {
  const cv = profil[`cv_${lang}`];
  return `<div class="actions">
      <a class="bouton plein" href="${url(lang, 'contact')}#ecrire">${esc(t.meta.ecrire)}</a>
      ${cv ? `<a class="bouton verre" href="${esc(cv)}" download>${esc(t.meta.cv)}</a>` : ''}
    </div>
    <p class="adresse"><a href="mailto:${esc(profil.email)}">${esc(profil.email)}</a></p>`;
}

// l'adresse en grand, et le formulaire ; contact.php (hébergement OVH) transmet le message
function ecrire(t, lang, profil) {
  const e = t.ecrire;
  const cv = profil[`cv_${lang}`];
  const dits = ['envoi', 'envoye', 'incomplet', 'trop', 'erreur'].map((k) => ` data-${k}="${esc(e[k])}"`).join('');
  return `<div class="ecrire" id="ecrire">
      <div class="ecrire-gauche">
        <h2>${esc(e.titre)}</h2>
        <p>${esc(e.aide)}</p>
        <a class="ecrire-adresse" href="mailto:${esc(profil.email)}">${esc(profil.email).replace('@', '@<wbr>')}</a>
        <div class="actions"><button class="bouton verre copier" type="button" data-adresse="${esc(profil.email)}" data-fait="${esc(e.copie)}">${esc(e.copier)}</button>${cv ? `<a class="bouton verre" href="${esc(cv)}" download>${esc(t.meta.cv)}</a>` : ''}</div>
      </div>
      <form method="post" action="${esc(profil.site)}/contact.php"${dits}>
        <input type="hidden" name="langue" value="${lang}">
        <label class="ecrire-piege" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
        <label>${esc(e.nom)}<input name="nom" required maxlength="80" autocomplete="name"></label>
        <label>${esc(e.email)}<input name="email" type="email" required maxlength="200" autocomplete="email"></label>
        <label>${esc(e.message)}<textarea name="message" required maxlength="5000" rows="6"></textarea></label>
        <button class="bouton" type="submit">${esc(e.envoyer)}</button>
        <p class="ecrire-etat" role="status" tabindex="-1"></p>
      </form>
    </div>`;
}

function recu(t, p, lang, profil) {
  return `<div class="recu" hidden><div class="recu-papier">
        <p class="recu-entete">${esc(t.meta.ticket_entete)}</p>
        ${profil.photo ? `<img class="recu-photo" src="${esc(profil.photo)}" alt="${esc(profil.nom)}" width="260" height="260">` : ''}
        <p class="recu-nom">${esc(profil.nom)}</p>
        <ul>${p.ticket.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('')}</ul>
        <p class="recu-total"><span>${esc(t.meta.ticket_total)}</span><b>${esc(p.total)}</b></p>
        <p class="recu-liens"><a href="mailto:${esc(profil.email)}">${esc(profil.email)}</a><a href="${esc(profil[`cv_${lang}`])}" download>${esc(t.meta.cv)}</a></p>
        <p class="recu-merci">${esc(t.meta.ticket_merci)}</p>
      </div></div>`;
}

function paiement(t, profil, suite = '') {
  return `<div class="paiement">
      <div class="comptoir">
        <button class="carte verre" type="button" aria-label="${esc(t.meta.payer)}"><i></i><span>${esc(profil.nom)}</span></button>
        <div class="terminal" data-ecran="${esc(t.meta.terminal_ecran)}" data-ok="${esc(t.meta.terminal_ok)}"><img class="terminal-repli" src="/models/terminal.webp" alt=""></div>
        <p class="terminal-etat" role="status">${esc(t.meta.terminal_ecran)}</p>
      </div>
      ${suite}
    </div>`;
}

// le film de présentation : large sur ordinateur, vertical sur téléphone
function film(t, lang) {
  return `<section class="film" id="film" aria-label="${esc(t.film.titre)}">
    <div class="film-cadre">
      <video playsinline muted preload="none" poster="/film/affiche.webp" data-large="/film/yanis.mp4?v=2" data-leger="/film/yanis-leger.mp4?v=2" data-haut="/film/yanis-vertical.mp4?v=2" data-affiche-haut="/film/affiche-verticale.webp">${lang === 'fr' ? '' : `<track kind="subtitles" srclang="${lang}" label="${NOMS[lang][1]}" src="/film/${lang}.vtt" default>`}</video>
      <button class="film-son" type="button">${esc(t.film.son)}</button>
    </div>
  </section>`;
}

// L'interaction propre à chaque page
const SCENES = {
  accueil: (t, lang, profil) => `
    <div class="raisons">
      <h2>${esc(t.jeux.raisons_titre)}</h2>
      ${t.jeux.raisons.map(([a, b, pg]) => `<a class="raison ${pg}" href="${url(lang, pg)}"><b>${esc(a)}</b><span>${esc(b)}</span></a>`).join('')}
    </div>
    <h2>${esc(t.jeux.portes_titre)}</h2>
    <div class="portes">${PAGES.slice(1).map((pg, i) => `<a class="porte ${pg}" href="${url(lang, pg)}"><span class="lueur"></span><b>${esc(t.nav[pg])}</b><small>${esc(t.jeux.portes[i])}</small></a>`).join('')}</div>
    <div class="parler"><h2>${esc(t.jeux.fin_titre)}</h2>${liens(t, lang, profil)}</div>`,
  terrain: (t, lang, profil) => `
    <h2>${esc(t.jeux.caisse_titre)}</h2><p class="aide">${esc(t.jeux.caisse_aide)}</p>
    <div class="caisse" data-fin="${esc(t.jeux.caisse_fin)}">
      <div class="articles">${t.jeux.caisse_articles.map((a) => `<button class="article verre" type="button">${esc(a)}</button>`).join('')}</div>
      <div class="rayon" aria-hidden="true"></div>
      <div class="liste verre"><b>${esc(t.jeux.caisse_total)}</b><ol class="scannes"></ol><p class="caisse-etat" role="status">${esc(t.jeux.caisse_vide)}</p></div>
    </div>
    ${paiement(t, profil)}`,
  batir: (t) => `
    <h2>${esc(t.jeux.jours_titre)}</h2><p class="aide">${esc(t.jeux.jours_aide)}</p>
    <div class="jours" dir="ltr">
      <p class="jour"><span>${esc(t.jeux.jours_jour)}</span> <b class="jour-nombre">1</b></p>
      <canvas aria-hidden="true"></canvas>
      <div class="reglette verre"><input type="range" min="1" max="30" value="1" aria-label="${esc(t.jeux.jours_aide)}"></div>
      <ol class="etapes">${t.jeux.jours_etapes.map((e) => `<li>${esc(e)}</li>`).join('')}</ol>
    </div>`,
  signer: (t) => `
    <h2>${esc(t.jeux.signature_titre)}</h2><p class="aide">${esc(t.jeux.signature_aide)}</p>
    <div class="signature verre" data-ok="${esc(t.jeux.signature_ok)}" data-vide="${esc(t.jeux.signature_vide)}">
      <canvas aria-label="${esc(t.jeux.signature_titre)}"></canvas>
      <div class="actions"><button class="bouton effacer" type="button">${esc(t.jeux.signature_effacer)}</button><button class="bouton plein valider" type="button">${esc(t.jeux.signature_valider)}</button></div>
      <p class="signature-etat" role="status"></p>
    </div>`,
  livrer: (t) => `
    <h2>${esc(t.jeux.galerie_titre)}</h2>
    <div class="galerie" dir="ltr">
      <div class="piste" tabindex="0" role="group" aria-label="${esc(t.jeux.galerie_titre)}">${PROJETS.map((n, i) => `<figure><img src="/img/projets/${n}.webp" alt="${esc(t.jeux.galerie[i])}"><figcaption>${esc(t.jeux.galerie[i])}</figcaption></figure>`).join('')}</div>
      <div class="actions"><button class="bouton verre avant" type="button" aria-label="${esc(t.jeux.galerie_avant)}">←</button><button class="bouton verre apres" type="button" aria-label="${esc(t.jeux.galerie_apres)}">→</button></div>
    </div>`,
  contact: (t, lang, profil) => `
    ${ecrire(t, lang, profil)}
    <h2>${esc(t.jeux.contact_titre)}</h2><p class="aide">${esc(t.jeux.contact_aide)}</p>
    ${paiement(t, profil, recu(t, t.pages.contact, lang, profil))}`,
};

export function pageHtml(lang, page, t, profil) {
  const autres = LANGS.filter((l) => l !== lang);
  const p = t.pages[page];
  const titre = page === 'accueil' ? t.meta.titre : `${t.nav[page]}, Yanis Bouchouka`;
  const suivante = PAGES[PAGES.indexOf(page) + 1];
  const nav = PAGES.map((pg) => `<a href="${url(lang, pg)}"${pg === page ? ' aria-current="page"' : ''}>${esc(t.nav[pg])}</a>`).join('');
  // une phrase longue s'écrit plus petit ; sur l'accueil, deux phrases encadrent l'objet
  const corps = (h) => ` style="--k:${Math.min(1, Math.sqrt(26 / h.length)).toFixed(3)}"`;
  const phrases = (h) => { const m = page === 'accueil' && h.match(/^(.+?[.!?؟]) (.+)$/); return m ? `<span>${esc(m[1])}</span> <span>${esc(m[2])}</span>` : `<span>${esc(h)}</span>`; };
  const diapos = p.diapos.map(([h, s]) => `<div class="diapo"${corps(h)}><h2>${phrases(h)}</h2>${s ? `<p>${esc(s)}</p>` : ''}</div>`).join('\n      ');
  return `<!doctype html>
<html lang="${lang}"${lang === 'ar' ? ' dir="rtl"' : ''} class="${page} debut">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titre)}</title>
${apercu(t, profil, lang, url(lang, page), titre)}
${autres.map((l) => `<link rel="alternate" hreflang="${l}" href="${url(l, page)}" vite-ignore>`).join('')}
<link rel="icon" href="/favicon.svg">
<script>document.documentElement.classList.add("js");setTimeout(function(){if(!window.scenePrete)document.documentElement.classList.remove("js")},8000)</script>
<script type="module" src="/src/main.js"></script>
</head>
<body>
<canvas class="lumiere" aria-hidden="true"></canvas>
<header class="barre">
  <nav class="sommaire verre" data-flou="9" aria-label="${esc(t.meta.menu)}">${nav}</nav>
  <div class="langues verre" role="group" aria-label="${esc(t.meta.langues)}">${autres.map((l) => `<a class="langue" href="${url(l, page)}" hreflang="${l}" lang="${l}" aria-label="${NOMS[l][1]}">${NOMS[l][0]}</a>`).join('')}</div>
  <button class="son verre" data-flou="9" type="button" aria-pressed="false" aria-label="${esc(t.meta.musique)}" title="${esc(t.meta.musique)}"><i></i><i></i><i></i><i></i></button>
</header>
<main>
  <section class="keynote" style="--n:${p.diapos.length}"${page === 'accueil' ? ' data-objets="magasin agence talents terminal"' : ''}>
    <div class="diapos">
      ${page === 'accueil' ? '<div class="scene3d" aria-hidden="true"><canvas class="objet"></canvas><i class="laser"></i></div>' : '<i class="goutte" aria-hidden="true"></i>'}
      <div class="diapo la"${corps(p.titre)}><h1>${phrases(p.titre)}</h1><div class="sous"><p>${esc(p.sous)}</p>${page === 'accueil' ? `<a class="bouton plein voir-film" href="#film">${esc(t.film.voir)}</a>` : ''}${page === 'contact' ? `<a class="bouton plein voir-ecrire" href="#ecrire">${esc(t.meta.ecrire)}</a>` : ''}</div></div>
      ${diapos}
    </div>
    <p class="defiler">${esc(t.meta.defiler)}<span class="touches">${esc(t.meta.defiler_touches)}</span></p>
  </section>
  ${page === 'accueil' ? film(t, lang) : ''}
  <section class="acte">${SCENES[page](t, lang, profil)}
  </section>
  ${suivante ? `<a class="suite" href="${url(lang, suivante)}"><small>${esc(t.meta.suivant)}</small><span>${esc(t.nav[suivante])}</span></a>` : ''}
</main>
<div class="guide" data-grand="${page === 'accueil' ? 'oui' : 'non'}" data-mots="${esc(JSON.stringify(t.guide[page]))}" data-cv="${esc(profil[`cv_${lang}`])}"><button type="button" aria-label="${esc(t.meta.guide)} : ${esc(t.meta.guide_question)}" aria-haspopup="dialog"><canvas></canvas><span class="guide-invite">${esc(t.meta.guide_question)}</span></button><p class="guide-bulle" aria-hidden="true"></p></div>
</body>
</html>
`;
}

function racine(profil) {
  const t = lire('fr.json');
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>${esc(t.meta.titre)}</title>
${apercu(t, profil, 'fr', '/', t.meta.titre)}
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="alternate" hreflang="fr" href="/fr/" vite-ignore><link rel="alternate" hreflang="en" href="/en/" vite-ignore><link rel="alternate" hreflang="ar" href="/ar/" vite-ignore>
<script>var l=localStorage.getItem('langue')||(navigator.language||'fr').slice(0,2).toLowerCase();location.replace(l==='fr'||l==='ar'?'/'+l+'/':'/en/')</script>
</head><body style="background:#0b0d12"><p><a href="/fr/">Français</a> · <a href="/en/">English</a> · <a href="/ar/">العربية</a></p></body></html>
`;
}

export function buildPages(outDir = join(ROOT, 'site')) {
  const profil = lire('profil.json');
  const ecrits = [];
  for (const lang of LANGS) {
    const t = lire(`${lang}.json`);
    for (const page of PAGES) {
      if (!t.pages[page]) throw new Error(`page ${page} absente de ${lang}.json`);
      const dir = join(outDir, lang, page === 'accueil' ? '' : page);
      mkdirSync(dir, { recursive: true });
      const html = pageHtml(lang, page, t, profil);
      if (/undefined|\{\{/.test(html)) throw new Error(`texte manquant dans ${lang}/${page}`);
      writeFileSync(join(dir, 'index.html'), html);
      ecrits.push(join(dir, 'index.html'));
    }
  }
  writeFileSync(join(outDir, 'index.html'), racine(profil));
  ecrits.push(join(outDir, 'index.html'));
  return ecrits;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cles = LANGS.map((l) => keysOf(lire(`${l}.json`)).sort().join());
  if (new Set(cles).size > 1) { console.error('fr.json, en.json et ar.json n\'ont pas les mêmes clés'); process.exit(1); }
  console.log(`${buildPages().length} pages générées`);
}
