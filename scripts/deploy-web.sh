#!/bin/sh
# Construit la version web et la publie en production sur Vercel (projet « youtag »).
set -e
cd "$(dirname "$0")/.."
npm run build:web

# Vercel n'envoie jamais un dossier nommé node_modules, or l'export y range polices et icônes.
# On le renomme et une réécriture garde les adresses d'origine valides.
if [ -d dist/assets/node_modules ]; then
  mv dist/assets/node_modules dist/assets/vendor
fi
cat > dist/vercel.json <<'JSON'
{
  "rewrites": [
    { "source": "/assets/node_modules/:path*", "destination": "/assets/vendor/:path*" }
  ]
}
JSON

vercel link --yes --project youtag --cwd dist
vercel deploy --prod --yes --cwd dist

# Le dossier local retrouve sa forme d'origine, pour rester servable tel quel en local.
mv dist/assets/vendor dist/assets/node_modules
rm dist/vercel.json
