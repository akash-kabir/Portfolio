const IDLE_MS = 10_000;
export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export const narrow = matchMedia("(max-width: 767px)");
type Point = { x: number; y: number };
type Drag = Point & { id: number; button: HTMLButtonElement; start: Point; tilt: number; touch: boolean };

// Tech Stack uses a free-form layout. Interests uses the button's CSS anchor
// inside its row. Both store dropped positions as fractions of the whole board.
export function bindStickerDrag(
  root: HTMLElement,
  onDragChange: (held: boolean) => void,
  layout?: (mobile: boolean) => Point[],
) {
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>(".book-sticker"));
  if (!buttons.length) return;
  const moved = new Map<HTMLButtonElement, Point>();
  const homes = new Map<HTMLButtonElement, Point & { halfWidth: number; halfHeight: number }>();
  let width = 0, height = 0, size = 0, layer = 0;
  let mobileLayout: boolean | undefined;
  let drag: Drag | null = null;
  let pending: Point & { id: number; timer: number } | null = null;
  let idle = 0, lastInput = 0;

  function place(button: HTMLButtonElement, x: number, y: number) {
    const home = homes.get(button)!;
    x = Math.max(home.halfWidth, Math.min(1 - home.halfWidth, x));
    y = Math.max(home.halfHeight, Math.min(1 - home.halfHeight, y));
    if (Math.hypot(home.x - x, home.y - y) < .0001) {
      button.style.transform = "";
      moved.delete(button);
      return;
    }
    button.style.transform = `translate(${(x - home.x) * width}px, ${(y - home.y) * height}px)`;
    moved.set(button, { x, y });
  }

  // Read geometry only at layout time. The frozen small viewport height in
  // viewport.ts keeps the section stable when a mobile toolbar comes and goes.
  function measure() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    const stickerSize = buttons[0].offsetWidth;
    const mobile = narrow.matches;
    if (layout && w === width && h === height && stickerSize === size && mobileLayout === mobile) return;
    width = w;
    height = h;
    size = stickerSize;
    mobileLayout = mobile;
    const positions = layout?.(mobile);
    buttons.forEach((button, i) => {
      const row = button.parentElement!;
      const home = positions?.[i] ?? {
        x: button.offsetLeft / w,
        y: (row.offsetTop + row.clientTop + button.offsetTop) / h,
      };
      homes.set(button, {
        ...home,
        halfWidth: .55 * (positions ? size : button.offsetWidth) / w,
        halfHeight: .55 * (positions ? size : button.offsetHeight) / h,
      });
    });
    buttons.forEach((button, i) => {
      if (positions) {
        button.style.left = positions[i].x * 100 + "%";
        button.style.top = positions[i].y * 100 + "%";
      }
      const point = moved.get(button);
      if (point) place(button, point.x, point.y);
    });
  }
  measure();
  const resize = new ResizeObserver(measure);
  resize.observe(root);
  resize.observe(buttons[0]);
  if (!layout) buttons.forEach(button => resize.observe(button.parentElement!));

  function reset() {
    idle = 0;
    let order = 0;
    moved.forEach((_, button) => {
      const from = button.style.transform;
      if (reduced.matches) {
        button.style.transform = "";
        button.style.zIndex = "";
        return;
      }
      // Lift in place, glide home, then settle. Keep the dropped position
      // underneath the animation until it finishes or the user grabs it again.
      const flight = button.animate([
        { transform: from + " translateY(0px) scale(1)", easing: "ease-out" },
        { transform: from + " translateY(-12px) scale(1.07)", offset: .13, easing: "cubic-bezier(.38,0,.28,1)" },
        { transform: "translate(0px, 0px) translateY(-7px) scale(1.04)", offset: .84, easing: "ease-in" },
        { transform: "translateY(1px) scale(.985)", offset: .93, easing: "ease-out" },
        { transform: "none" },
      ], { duration: 1120, delay: order++ * 75, fill: "both" });
      flight.onfinish = () => {
        button.style.transform = "";
        button.style.zIndex = "";
        flight.cancel();
      };
    });
    moved.clear();
  }
  function checkIdle() {
    const remaining = IDLE_MS - (performance.now() - lastInput);
    if (remaining > 0) idle = window.setTimeout(checkIdle, remaining);
    else reset();
  }
  function restartClock() {
    if (drag || !moved.size) return;
    lastInput = performance.now();
    if (!idle) idle = window.setTimeout(checkIdle, IDLE_MS);
  }

  function raise(button: HTMLButtonElement) {
    // A returning sticker can be picked up again at its current position.
    const home = homes.get(button)!;
    const flights = button.getAnimations();
    if (flights.length) {
      const transform = getComputedStyle(button).transform;
      const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
      flights.forEach(flight => {
        flight.onfinish = null;
        flight.cancel();
      });
      place(button, home.x + matrix.m41 / width, home.y + matrix.m42 / height);
    }
    button.style.zIndex = String(++layer);
    return moved.get(button) ?? home;
  }

  function pick(button: HTMLButtonElement, id: number, x: number, y: number, touch: boolean) {
    window.clearTimeout(idle);
    idle = 0;
    drag = { id, button, x, y, touch, tilt: 0, start: raise(button) };
    delete button.dataset.dropped;
    button.dataset.held = "true";
    root.dataset.hint = "done";
    onDragChange(true);
  }
  function move(d: Drag, x: number, y: number) {
    const dx = x - d.x, dy = y - d.y;
    const tilt = Math.round(10 * dx / (.4 * size + Math.hypot(dx, dy)));
    if (tilt !== d.tilt && !reduced.matches) {
      d.button.style.setProperty("--tilt", tilt + "deg");
      d.tilt = tilt;
    }
    place(d.button, d.start.x + dx / width, d.start.y + dy / height);
  }
  function drop() {
    if (!drag) return;
    const { button, touch } = drag;
    drag = null;
    delete button.dataset.held;
    if (!touch) button.dataset.dropped = "true";
    button.style.removeProperty("--tilt");
    onDragChange(false);
    restartClock();
  }
  function cancelPress() {
    if (pending) window.clearTimeout(pending.timer);
    pending = null;
  }
  function target(e: Event) {
    return (e.target as Element).closest<HTMLButtonElement>(".book-sticker");
  }

  // Let ordinary swipes reach Lenis. Only a stationary press claims a touch.
  function touchStart(e: TouchEvent) {
    cancelPress();
    const button = target(e);
    if (!button || drag || e.touches.length !== 1) return;
    const { identifier: id, clientX: x, clientY: y } = e.touches[0];
    const timer = window.setTimeout(() => {
      pending = null;
      if (!drag) pick(button, id, x, y, true);
    }, 200);
    pending = { id, x, y, timer };
  }
  function touchMove(e: TouchEvent) {
    const finger = e.touches[0];
    if (pending && (e.touches.length !== 1 || finger.identifier !== pending.id ||
        Math.hypot(finger.clientX - pending.x, finger.clientY - pending.y) >= 8)) cancelPress();
    if (!drag?.touch) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    if (finger.identifier === drag.id) move(drag, finger.clientX, finger.clientY);
  }
  function touchEnd(e: TouchEvent) {
    cancelPress();
    const held = drag;
    if (held?.touch && !Array.from(e.touches).some(t => t.identifier === held.id)) drop();
  }
  function down(e: PointerEvent) {
    const button = target(e);
    if (!button || drag || !e.isPrimary || e.pointerType === "touch" || e.button !== 0) return;
    button.setPointerCapture(e.pointerId);
    pick(button, e.pointerId, e.clientX, e.clientY, false);
  }
  function pointerMove(e: PointerEvent) {
    if (idle) lastInput = performance.now();
    if (drag && !drag.touch && drag.id === e.pointerId) move(drag, e.clientX, e.clientY);
  }
  function release(e: PointerEvent) {
    if (drag && !drag.touch && drag.id === e.pointerId) drop();
  }
  function keyDown(e: KeyboardEvent) {
    const button = target(e);
    if (!button || drag) return;
    const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
    const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    if (!dx && !dy) return;
    e.preventDefault();
    const point = raise(button);
    place(button, point.x + dx * size * .1 / width, point.y + dy * size * .1 / height);
    restartClock();
  }
  function click(e: MouseEvent) {
    const button = target(e);
    if (button && e.detail === 0) { raise(button); restartClock(); }
  }


  const events = new AbortController();
  const { signal } = events;
  root.addEventListener("pointerdown", down, { signal });
  root.addEventListener("pointermove", pointerMove, { signal });
  root.addEventListener("pointerup", release, { signal });
  root.addEventListener("pointercancel", release, { signal });
  root.addEventListener("lostpointercapture", release, { signal });
  root.addEventListener("touchstart", touchStart, { passive: true, signal });
  root.addEventListener("touchmove", touchMove, { passive: false, signal });
  root.addEventListener("touchend", touchEnd, { signal });
  root.addEventListener("touchcancel", touchEnd, { signal });
  root.addEventListener("keydown", keyDown, { signal });
  root.addEventListener("click", click, { signal });
  function cancelDrag() { cancelPress(); drop(); }
  window.addEventListener("blur", cancelDrag, { signal });

  return {
    measure,
    cancelDrag,
    dispose() {
      events.abort();
      cancelPress();
      resize.disconnect();
      window.clearTimeout(idle);
      buttons.forEach(button => button.getAnimations().forEach(animation => animation.cancel()));
      if (drag) onDragChange(false);
    },
  };
}
