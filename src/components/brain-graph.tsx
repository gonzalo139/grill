export type Graph = { categorias: Record<string, string[]>; relaciones?: [string, string][] };

const CATS: [string, string, string][] = [
  ["offer", "Oferta", "#2563eb"], ["audience", "Cliente", "#16a34a"], ["brand_voice", "Voz", "#d97706"],
  ["competitors", "Competencia", "#dc2626"], ["goals", "Objetivos", "#7c3aed"],
];

/** Mapa de conceptos del negocio: centro → 5 áreas → conceptos. SVG puro, sin librerías. */
export function BrainGraph({ graph, name }: { graph: Graph; name: string }) {
  const W = 760, H = 560, cx = W / 2, cy = H / 2, r1 = 130, r2 = 245;
  const pos = new Map<string, { x: number; y: number }>();
  const nodes: React.ReactNode[] = [];
  const lines: React.ReactNode[] = [];

  CATS.forEach(([key, label, color], i) => {
    const a = (i / CATS.length) * Math.PI * 2 - Math.PI / 2;
    const p = { x: cx + Math.cos(a) * r1, y: cy + Math.sin(a) * r1 };
    lines.push(<line key={`c${key}`} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={color} strokeOpacity={0.5} />);
    nodes.push(
      <g key={`n${key}`}>
        <circle cx={p.x} cy={p.y} r={30} fill={color} />
        <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={11} fill="#fff" fontWeight={600}>{label}</text>
      </g>,
    );
    const items = (graph.categorias[key] ?? []).slice(0, 4);
    const spread = 0.34;
    items.forEach((t, j) => {
      const aa = a + (j - (items.length - 1) / 2) * spread;
      const q = { x: cx + Math.cos(aa) * r2, y: cy + Math.sin(aa) * r2 };
      pos.set(t.toLowerCase(), q);
      lines.push(<line key={`l${key}${j}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={color} strokeOpacity={0.3} />);
      const anchor = Math.cos(aa) > 0.3 ? "start" : Math.cos(aa) < -0.3 ? "end" : "middle";
      const dx = anchor === "start" ? 8 : anchor === "end" ? -8 : 0;
      const dy = anchor === "middle" ? (Math.sin(aa) > 0 ? 18 : -10) : 4;
      nodes.push(
        <g key={`t${key}${j}`}>
          <circle cx={q.x} cy={q.y} r={5} fill={color} />
          <text x={q.x + dx} y={q.y + dy} textAnchor={anchor} fontSize={11} fill="currentColor">{t.length > 34 ? t.slice(0, 33) + "…" : t}</text>
        </g>,
      );
    });
  });

  (graph.relaciones ?? []).slice(0, 6).forEach(([a, b], i) => {
    const p = pos.get(a.toLowerCase()), q = pos.get(b.toLowerCase());
    if (p && q) lines.push(<line key={`r${i}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#888" strokeDasharray="4 3" />);
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="card w-full text-stone-700" role="img" aria-label={`Mapa de conceptos de ${name}`}>
      {lines}
      <circle cx={cx} cy={cy} r={38} fill="#111" />
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize={12} fill="#fff" fontWeight={700}>{name.length > 12 ? name.slice(0, 11) + "…" : name}</text>
      {nodes}
    </svg>
  );
}
