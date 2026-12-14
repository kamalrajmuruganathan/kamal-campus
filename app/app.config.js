// Configuration Expo : app.json, plus un réglage pris dans l'environnement au moment de la construction.
//  - KC_BASE_URL : dossier de l'appli web. Sans lui : celui d'app.json (« /kamal-campus/app », GitHub Pages).
//    Cloudflare Pages (.github/workflows/cloudflare.yml) construit avec KC_BASE_URL=/app.
export default ({ config }) => (process.env.KC_BASE_URL
  ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.KC_BASE_URL } }
  : config);
