#!/usr/bin/env bash
# Assemble le site publié : vitrine à la racine, appli web dans app/.
#   bash scripts/assembler-site.sh [dossier]      (par défaut : site)
# À lancer depuis la racine du dépôt, après « cd app && npm run preparer && npx expo export --platform web ».
# Utilisé par .github/workflows/pages.yml (GitHub Pages) et .github/workflows/cloudflare.yml (Cloudflare Pages).
set -euo pipefail
SITE="${1:-site}"
rm -rf "$SITE" && mkdir -p "$SITE/app"
cp web-vitrine/*.html "$SITE/"
# Une page « Réviser la 3e gratuitement » par classe, sitemap.xml et robots.txt,
# calculés depuis contenu/ et l'index (après « npm run preparer »).
node outils/generer-vitrine-classes.mjs "$SITE"
# Nombre réel de chapitres (un dossier contenu/<niveau>/<parcours>/<slug>/ par chapitre)
# écrit dans chaque <span class="nb-chapitres">…</span> de la vitrine.
NB=$(ls -d contenu/*/*/*/ | wc -l)
sed -i -E "s#(<span class=\"nb-chapitres\">)[0-9]+(</span>)#\1${NB}\2#g" "$SITE"/*.html
echo "Vitrine : ${NB} chapitres"
# KC_DIST : export Expo à utiliser (par défaut app/dist ; les tests e2e en ont un par cible).
cp -r "${KC_DIST:-app/dist}"/* "$SITE/app/"
touch "$SITE/.nojekyll" "$SITE/app/.nojekyll"
echo "Site assemblé : $(find "$SITE" -type f | wc -l) fichiers"
