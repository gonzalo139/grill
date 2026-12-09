// Color de cada agente (avatar). Si aparece un agente nuevo sin color, usa el índigo de marca.
const COLORS: Record<string, string> = {
  lia: "#0d9488", brio: "#4f46e5", nora: "#0284c7", luna: "#db2777", toni: "#65a30d", isa: "#e11d48",
  pablo: "#ea580c", marta: "#7c3aed", max: "#ca8a04", santi: "#0891b2", sonia: "#16a34a", noa: "#d946ef",
};
export const agentColor = (id: string) => COLORS[id] ?? "#4f46e5";
