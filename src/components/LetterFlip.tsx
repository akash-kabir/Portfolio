import { useEffect, useRef } from "react";
import { letterIcons } from "../data/letterIcons";
export function LetterFlip({
  letter,
  position,
}: {
  letter: string;
  position: number;
}) {
  const icon = letterIcons[position];
  const button = useRef<HTMLButtonElement>(null);
  const setOpen = (v: boolean) =>
    button.current?.classList.toggle("flipped", v);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);
  if (!icon) return <span>{letter}</span>;
  function enter() {
    clearTimeout(timeout.current);
    setOpen(true);
  }
  function leave() {
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setOpen(false), 400);
  }
  return (
    <button
      type="button"
      ref={button}
      className="letter"
      aria-label={letter + " · " + icon.name}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") enter();
      }}
      onPointerLeave={leave}
      onClick={(e) => {
        if (e.detail === 0 || matchMedia("(hover:none)").matches) {
          enter();
          timeout.current = setTimeout(() => setOpen(false), 1500);
        }
      }}
      onBlur={leave}
    >
      <span className="rotor" aria-hidden="true">
        <span className="glyph">{letter}</span>
        <span
          className="icon-side"
          style={{ color: icon.color, fontSize: (icon.scale ?? 1) + "em" }}
        >
          {icon.src ? (
            <img src={icon.src} alt="" />
          ) : (
            <svg viewBox="0 0 24 24">
              <path fill="currentColor" d={icon.path} />
            </svg>
          )}
        </span>
      </span>
    </button>
  );
}
