import { Component } from "react";

/* Filet de sécurité : si un écran plante (bug, fichier d'écran introuvable après une
   mise à jour, données inattendues), on affiche un message avec un bouton « Recharger »
   au lieu d'un écran blanc. Les données restent intactes dans le stockage local. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[APEX] Erreur d'affichage :", error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    // Après une mise à jour, l'ancien fichier d'un écran chargé à la demande peut ne plus exister.
    const isChunkError = /dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(String(error?.message || error));
    return (
      <div role="alert" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
        background: "#0b0e13", color: "#e8ecf2", fontFamily: "Inter, system-ui, sans-serif", textAlign: "center" }}>
        <div style={{ maxWidth: 380 }}>
          <div style={{ fontSize: 44, marginBottom: 12 }} aria-hidden="true">⚠️</div>
          <h1 style={{ fontSize: 20, fontWeight: 900, margin: "0 0 8px" }}>
            {isChunkError ? "Une mise à jour est disponible" : "Oups, quelque chose s'est mal passé"}
          </h1>
          <p style={{ opacity: 0.7, fontSize: 14, lineHeight: 1.5, margin: "0 0 20px" }}>
            {isChunkError
              ? "Recharge l'appli pour utiliser la dernière version."
              : "Tes données sont toujours enregistrées sur ton appareil. Recharge l'appli pour continuer."}
          </p>
          <button type="button" onClick={() => window.location.reload()}
            style={{ background: "#4f8cff", color: "#fff", border: "none", borderRadius: 12, padding: "12px 22px",
              fontSize: 15, fontWeight: 800, cursor: "pointer" }}>
            Recharger
          </button>
          {import.meta.env.DEV && (
            <pre style={{ marginTop: 20, textAlign: "left", fontSize: 11, opacity: 0.6, whiteSpace: "pre-wrap" }}>{String(error?.stack || error)}</pre>
          )}
        </div>
      </div>
    );
  }
}
