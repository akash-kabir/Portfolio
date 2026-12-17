// The transparent samples retain the layer's RGB, including at the square's edges.
function feather(rgb: string, core: number, peak: number) {
  const stops = Array.from({ length: 19 }, (_, i) => {
    const t = i === 0 ? 0 : core + (1 - core) * (i - 1) / 17;
    const x = Math.max(0, (t - core) / (1 - core));
    const alpha = peak * (1 - x ** 3 * (x * (6 * x - 15) + 10));
    return `rgb(${rgb} / ${alpha.toFixed(5)}) ${(100 * t).toFixed(3)}%`;
  });
  return `radial-gradient(circle closest-side, ${stops.join(",")})`;
}

const backgroundImage = [
  feather("247 247 247", 0.30, 1),
  feather("228 241 250", 0.15, 0.75),
].join(",");

export function PaperReveal() {
  return (
    <div className="paper-viewport" aria-hidden="true">
      <div className="paper-reveal" style={{ backgroundImage }} />
    </div>
  );
}
