# Portfolio de Yanis Bouchouka

Site bilingue (français, anglais), Vite et WebGL.

    npm ci
    npm run dev     # http://localhost:5180
    npm test
    npm run build   # résultat dans dist/

Les textes sont dans `site/content/`. Cloudflare lit `wrangler.jsonc` et publie à chaque envoi sur `main`.

OVH : `.github/workflows/ovh.yml` teste, construit et envoie `dist/` dans `www` à chaque envoi sur `main`. Il n'efface jamais d'anciens fichiers sur le serveur.
