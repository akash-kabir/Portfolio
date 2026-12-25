import { useLayoutEffect } from "react";
import { useMouse } from "../hooks/useMouse";

export const cardPointer = matchMedia(
  "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
);
export const sectionFaces = ["(z_z)", "=(^.^)=", "(o_o)", "(^_^)"];
const widths = new Map<string, number>();
let pill: HTMLDivElement | null = null;
let face = sectionFaces[0], label = "", swapTimer = 0;

export function measureLabels(titles: string[]) {
  const probe = document.createElement("span");
  probe.className = "cursor";
  probe.style.cssText = "visibility:hidden;left:-10000px;width:max-content;transition:none";
  document.body.append(probe);
  for (const text of [...sectionFaces, "(^o^)", "copied!", "Drag me", "(•ᴗ•)", ...titles]) {
    if (widths.has(text)) continue;
    probe.textContent = text;
    widths.set(text, Math.ceil(probe.getBoundingClientRect().width));
  }
  probe.remove();
}

function paint() {
  if (!pill) return;
  const text = label || face;
  const width = widths.get(text);
  pill.style.width = width ? width + "px" : "";
  pill.firstElementChild!.textContent = text;
}

export function setFace(value: string) {
  if (face === value) return;
  face = value;
  if (!label && !swapTimer) paint();
}

function changeLabel(value: string) {
  if (label === value) return;
  label = value;
  if (!pill || swapTimer) return;
  if (!cardPointer.matches) {
    paint();
    return;
  }
  // Coalesce enter/leave events into one swap, always reading the latest label.
  pill.classList.add("swapping");
  swapTimer = window.setTimeout(() => {
    swapTimer = 0;
    paint();
    pill?.classList.remove("swapping");
  }, 80);
}

export function setLabel(title: string) {
  if (cardPointer.matches) changeLabel(title);
}
export function clearLabel() {
  changeLabel("");
}

export function Cursor() {
  const ref = useMouse();
  useLayoutEffect(() => {
    pill = ref.current;
    paint();
    return () => {
      clearTimeout(swapTimer);
      swapTimer = 0;
      pill = null;
      label = "";
    };
  }, [ref]);
  return (
    <div aria-hidden="true" className="cursor" ref={ref}>
      <span>{sectionFaces[0]}</span>
    </div>
  );
}
