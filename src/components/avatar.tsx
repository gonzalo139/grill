import { agentColor } from "@/lib/ui";

export function Avatar({ id, name, size = 32 }: { id: string; name: string; size?: number }) {
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: agentColor(id), fontSize: size * 0.42 }}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span aria-hidden className="inline-flex items-center justify-center rounded-lg bg-brand-600 font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.55 }}>B</span>
  );
}
