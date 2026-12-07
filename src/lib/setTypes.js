/* ============================ TYPES DE SÉRIE ==============================
   Chaque série peut avoir un type (champ `type`, absent = série normale) :
   - "warmup" (échauffement) : enregistrée et affichée, mais ne compte PAS dans les
     performances (records, 1RM, rangs, XP, volume, défis, progression automatique) ;
   - "drop" (dégressive) : série enchaînée sans repos avec une charge plus légère.
     Elle compte comme une série de travail normale.
   On change le type en touchant le numéro de la série (normale → É → D → normale). */

export const SET_TYPES = {
  warmup: { short: "É", label: "Échauffement", color: "#f59e0b" },
  drop: { short: "D", label: "Dégressive", color: "#a855f7" },
};
const ORDER = [undefined, "warmup", "drop"];

/* Type valide ou undefined (les données importées ou synchronisées ne sont pas fiables). */
export const cleanSetType = (t) => (typeof t === "string" && Object.prototype.hasOwnProperty.call(SET_TYPES, t) ? t : undefined);
export const isWarmup = (set) => set?.type === "warmup";
export const isDrop = (set) => set?.type === "drop";
/* Type suivant dans le cycle normale → échauffement → dégressive → normale. */
export const nextSetType = (t) => ORDER[(ORDER.indexOf(cleanSetType(t)) + 1) % ORDER.length];
/* Copie de la série avec le type donné (sans champ `type` pour une série normale). */
export function withSetType(set, type) {
  const { type: _old, ...rest } = set || {};
  const t = cleanSetType(type);
  return t ? { ...rest, type: t } : rest;
}
/* Libellé affiché dans la colonne « Série » : É, D, ou le numéro parmi les séries normales. */
export function setLabel(sets, index) {
  const t = cleanSetType(sets?.[index]?.type);
  if (t) return SET_TYPES[t].short;
  let n = 0;
  for (let i = 0; i <= index; i++) if (!cleanSetType(sets[i]?.type)) n++;
  return String(n);
}
/* Description accessible du bouton de type. */
export const setTypeAria = (set) => {
  const t = cleanSetType(set?.type);
  return `Type de série : ${t ? SET_TYPES[t].label.toLowerCase() : "normale"}. Toucher pour changer.`;
};
/* Nombre de séries de travail (hors échauffement) : sert à comparer avec la routine. */
export const workSetCount = (sets) => (sets || []).filter((s) => !isWarmup(s)).length;
