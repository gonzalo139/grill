export const ASPECTS = [
  { id: "1:1", label: "Cuadrada (post)" },
  { id: "3:4", label: "Vertical (post o historia)" },
  { id: "16:9", label: "Horizontal (portada, YouTube)" },
] as const;
export type Aspect = (typeof ASPECTS)[number]["id"];

/** Video: solo 720p (el costo de Google crece con la resolución) y hasta 10 segundos. */
export const VIDEO_ASPECTS = [
  { id: "9:16", label: "Vertical (reel, TikTok, historia)" },
  { id: "16:9", label: "Horizontal (YouTube)" },
] as const;
export type VideoAspect = (typeof VIDEO_ASPECTS)[number]["id"];
export const VIDEO_SECONDS = [5, 8, 10] as const;
/** 1 crédito ≈ US$ 0,04-0,05; 720p cuesta ~US$ 0,07 por segundo. */
export const videoCredits = (seconds: number) => Math.ceil(seconds * 1.5);
