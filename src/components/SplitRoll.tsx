import type { CSSProperties } from "react";

export function SplitRoll({ text }: { text: string }) {
  return <span className="split-roll" aria-hidden="true">
    {Array.from(text, (letter, i) =>
      <span key={i} style={{ "--roll-delay": i * 7 + "ms" } as CSSProperties}>{letter}</span>
    )}
  </span>;
}
