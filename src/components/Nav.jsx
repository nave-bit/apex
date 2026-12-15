// Extrait de src/App.jsx (découpage automatique — logique inchangée).
import { S } from "../styles.js";

/* ========================= NAVIGATION (refonte) =======================
   Onglets en bas d'écran : Accueil · Séances · Exos · Nutrition · Amis · Journal · Profil.
   Chaque onglet a au plus une barre de sous-onglets (contrôle segmenté). */
export function Seg({ items, value, onChange }) {
  return (
    <div className="apx-seg" style={S.seg}>
      {items.map(([k, l]) => <button key={k} onClick={() => onChange(k)} style={{ ...S.segBtn, ...(value === k ? S.segBtnOn : {}) }}>{l}</button>)}
    </div>
  );
}
const NavIcon = ({ name, on }) => {
  const c = on ? "var(--accent,#e0245e)" : "currentColor";
  const p = { fill: "none", stroke: c, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden="true">
      {name === "accueil" && <><path {...p} d="M3 10.5 12 3l9 7.5" /><path {...p} d="M5 9.5V20h5v-6h4v6h5V9.5" /></>}
      {name === "seances" && <><path {...p} d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" /></>}
      {name === "exos" && <><rect {...p} x="4" y="4" width="7" height="7" rx="2" /><rect {...p} x="13" y="4" width="7" height="7" rx="2" /><rect {...p} x="4" y="13" width="7" height="7" rx="2" /><path {...p} d="M16.5 13.5v6M13.5 16.5h6" /></>}
      {name === "nutrition" && <><path {...p} d="M12 7.5c-1.6-1.6-6-1.4-6.5 3.2-.4 3.8 2.4 9.3 4.6 9.3 1 0 1.3-.5 1.9-.5s.9.5 1.9.5c2.2 0 5-5.5 4.6-9.3C18 6.1 13.6 5.9 12 7.5Z" /><path {...p} d="M12 7.5c0-2 1-3.6 3-4.5" /></>}
      {name === "amis" && <><circle {...p} cx="9" cy="8" r="3.2" /><path {...p} d="M3 19c.8-3.2 3.2-5 6-5s5.2 1.8 6 5" /><circle {...p} cx="17" cy="9" r="2.6" /><path {...p} d="M16.5 14.2c2.4.2 4 1.8 4.5 4.3" /></>}
      {name === "journal" && <><rect {...p} x="3.5" y="5" width="17" height="15" rx="3" /><path {...p} d="M3.5 10h17M8 3v4M16 3v4" /><path {...p} d="M8 14h3M8 17h6" /></>}
      {name === "profil" && <><circle {...p} cx="12" cy="8" r="4" /><path {...p} d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>}
    </svg>
  );
};
export function BottomNav({ tab, setTab, alerts, social = 0 }) {
  const items = [["accueil", "Accueil"], ["seances", "Séances"], ["exos", "Exos"], ["nutrition", "Nutrition"], ["amis", "Amis"], ["journal", "Journal"], ["profil", "Profil"]];
  return (
    <nav style={S.bottomNav}>
      {items.map(([k, l]) => (
        <button key={k} onClick={() => { setTab(k); try { window.scrollTo({ top: 0 }); } catch {} }} style={{ ...S.bottomBtn, ...(tab === k ? S.bottomBtnOn : {}) }}>
          <span style={{ position: "relative", lineHeight: 0 }}>
            <NavIcon name={k} on={tab === k} />
            {k === "journal" && alerts > 0 && <span style={S.navDot}>{alerts > 9 ? "9+" : alerts}</span>}
            {k === "amis" && social > 0 && <span style={{ ...S.navDot, background: "var(--accent,#e0245e)" }}>{social > 9 ? "9+" : social}</span>}
          </span>
          <span>{l}</span>
        </button>
      ))}
    </nav>
  );
}
