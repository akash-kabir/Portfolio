import gsap from "gsap";
export function mountPerf() {
  const box = document.createElement("output");
  box.id = "perf";
  box.style.cssText =
    "position:fixed;right:8px;top:8px;z-index:99999;background:#10202e;color:white;padding:7px;font:11px monospace;white-space:pre";
  document.body.append(box);
  const cold: number[] = [],
    steady: number[] = [];
  const garden: number[] = [];
  const butterflies: number[] = [];
  window.addEventListener("butterfly-draw", event => {
    butterflies.push((event as CustomEvent<number>).detail);
    if (butterflies.length > 90) butterflies.shift();
  });
  window.addEventListener("garden-draw", event => {
    garden.push((event as CustomEvent<number>).detail);
    if (garden.length > 90) garden.shift();
  });
  let start = 0,
    last = performance.now(),
    paint = 0,
    tasks = 0;
  window.addEventListener(
    "scroll",
    () => {
      start = performance.now();
      last = start;
    },
    { once: true, passive: true },
  );
  if (PerformanceObserver.supportedEntryTypes.includes("longtask"))
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (start && e.startTime >= start && e.startTime < start + 5000)
          tasks++;
    }).observe({ type: "longtask" });
  const stats = (a: number[]) => {
    if (!a.length) return "—";
    const sorted = [...a].sort((x, y) => x - y);
    return (
      (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) +
      " / " +
      sorted[Math.floor(a.length * 0.95)].toFixed(1)
    );
  };
  gsap.ticker.add(() => {
    const now = performance.now(),
      dt = now - last;
    last = now;
    if (start) {
      if (now - start < 3000) cold.push(dt);
      else {
        steady.push(dt);
        if (steady.length > 180) steady.shift();
      }
    }
    if (now - paint > 350) {
      paint = now;
      box.textContent =
        "avg / p95 ms\ncold " +
        stats(cold) +
        "\nsteady " +
        stats(steady) +
        "\ngarden (settled) " + stats(garden) + " · " + garden.length + " draws" +
        "\nbutterflies " + stats(butterflies) + " · " + butterflies.length + " frames" +
        "\nlong tasks " +
        tasks +
        " · DPR " +
        (document.body.dataset.dpr ?? "—") +
        " · draws " +
        (document.body.dataset.draws ?? "—");
    }
  });
}
