import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Politique de sécurité du contenu (CSP) : le navigateur refuse tout script,
// connexion ou iframe qui ne vient pas d'une source listée ici. Une faille XSS
// ne peut donc ni charger de code externe ni envoyer les données ailleurs.
function buildCsp(supabaseUrl) {
  let sb = "";
  try {
    const u = new URL(supabaseUrl);
    sb = ` ${u.origin} wss://${u.host}`;
  } catch {}
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob:",
    `connect-src 'self'${sb} https://noembed.com`,
    "frame-src https://www.youtube-nocookie.com",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
}

// Liste des fichiers produits par le build, lue par le service worker (public/sw.js) :
// - "precache" : téléchargés dès l'installation pour que l'appli marche hors-ligne
//   (y compris les écrans chargés à la demande et les emblèmes de rang) ;
// - "all" : tous les fichiers valides de cette version (les autres sont supprimés du cache).
function assetManifest() {
  return {
    name: "apex-asset-manifest",
    apply: "build",
    generateBundle(_options, bundle) {
      const all = Object.keys(bundle).filter((f) => f.startsWith("assets/")).map((f) => "/" + f).sort();
      const precache = all.filter((f) => /\.(js|css|webp|png|svg)$/.test(f) || /inter-latin-\d+-normal.*\.woff2$/.test(f));
      this.emitFile({ type: "asset", fileName: "asset-manifest.json", source: JSON.stringify({ precache, all }) });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [
      react(),
      assetManifest(),
      {
        // La CSP n'est ajoutée qu'au build : en dev, Vite injecte des scripts inline.
        name: "apex-csp",
        apply: "build",
        transformIndexHtml(html) {
          return html.replace(
            "<head>",
            `<head>\n    <meta http-equiv="Content-Security-Policy" content="${buildCsp(env.VITE_SUPABASE_URL)}" />\n    <meta name="referrer" content="strict-origin-when-cross-origin" />`
          );
        },
      },
    ],
    build: {
      sourcemap: false, // ne pas publier le code source lisible
    },
    server: {
      host: "localhost", // serveur de dev non exposé au réseau local
    },
  };
});
