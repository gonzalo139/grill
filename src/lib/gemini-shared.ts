export const ASPECTS = [
  { id: "1:1", label: "Cuadrada (post)" },
  { id: "3:4", label: "Vertical (post o historia)" },
  { id: "16:9", label: "Horizontal (portada, YouTube)" },
] as const;
export type Aspect = (typeof ASPECTS)[number]["id"];
