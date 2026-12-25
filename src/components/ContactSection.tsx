import { useEffect, useLayoutEffect, useRef, useMemo } from "react";
import { contactMotion } from "../lib/contactMotion";
import { bakeContact } from "../lib/bakeContact";
import { idle, prepareContact } from "../lib/warmup";
import { viewport } from "../lib/viewport";
import { contact } from "../data/site";

function Arrow({ kind }: { kind: "copy" | "external" | "top" }) {
  return (
    <span className="contact-arrow" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {kind === "copy" ? (
          <>
            <g className="copy-symbol">
              <rect x="8" y="8" width="12" height="13" rx="2" />
              <path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1" />
            </g>
            <path className="check-symbol" d="m4 12 5 5L20 6" />
          </>
        ) : kind === "top" ? (
          <path d="M12 20V4m-7 7 7-7 7 7" />
        ) : (
          <path className="external-symbol" d="M4 12h16m-7-7 7 7-7 7" />
        )}
      </svg>
    </span>
  );
}

const links = [
  { label: "GitHub", value: contact.githubLabel, href: contact.githubUrl },
  { label: "LinkedIn", value: contact.linkedinLabel, href: contact.linkedinUrl },
];

// The timelines push progress here without sending every frame through React.
export function useContactProgress() {
  return useMemo(() => {
    let motion: ReturnType<typeof contactMotion> | undefined;
    let edge = Infinity, last = 0;
    return {
      connect(next: typeof motion) {
        motion = next;
        if (motion) {
          motion.setEdge(edge);
          motion.paint(last);
        }
      },
      setEdge(value: number) { edge = value; motion?.setEdge(value); },
      paint(c: number) { last = c; motion?.paint(c); },
      tick(ms: number) { motion?.tick(ms); },
      resize() { motion?.resize(); },
    };
  }, []);
}

export function ContactSection({ axis, progress, onBackToTop, notify, id = "contact" }: {
  axis: "x" | "y";
  progress: ReturnType<typeof useContactProgress>;
  onBackToTop: () => void;
  notify: (s: string) => void;
  id?: string;
}) {
  const section = useRef<HTMLElement>(null);
  const home = id === "contact";
  useLayoutEffect(() => {
    const root = section.current!.parentElement!;
    if (home) prepareContact(idle().then(() => bakeContact(root, viewport.h)));
    else void bakeContact(root, viewport.svh).catch(() => {});
  }, [home]);
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const mount = () => {
      const motion = contactMotion(section.current!, axis === "y", media.matches);
      progress.connect(motion);
      return () => { progress.connect(undefined); motion.dispose(); };
    };
    let dispose = mount();
    const rebuild = () => { dispose(); dispose = mount(); };
    media.addEventListener("change", rebuild);
    return () => { media.removeEventListener("change", rebuild); dispose(); };
  }, [axis, progress]);

  const address = useRef<HTMLSpanElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    const button = address.current!.closest("button")!;
    try {
      await navigator.clipboard.writeText(contact.email);
      if (!address.current) return;
      button.classList.add("copied");
      status.current!.textContent = "Email address copied";
      notify("copied!");
    } catch {
      if (!address.current) return;
      const range = document.createRange();
      range.selectNodeContents(address.current!);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      status.current!.textContent = "Email selected. Copy the address.";
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      button.classList.remove("copied");
      status.current!.textContent = "";
      notify("");
    }, 1500);
  }

  const words = contact.headline.split(" ");
  const line = (parts: string[]) => (
    <span className="contact-line">
      {parts.map((word, i) => {
        const mark = word.indexOf("’");
        return (
          <span key={i}>{i > 0 && " "}<span className="contact-word">
            {mark < 0 ? word : <>{word.slice(0, mark)}<span className="sunset-mark">’</span>{word.slice(mark + 1)}</>}
          </span></span>
        );
      })}
    </span>
  );

  return (
    <>
      <canvas id={id + "-orb"} className="contact-orb" width="1024" height="1024" aria-hidden="true" />
      <div id={id + "-sky"} className="contact-sky" aria-hidden="true" />
      <canvas id={id + "-clouds"} className="contact-clouds" aria-hidden="true" />
      <section className="contact" ref={section} id={id} aria-labelledby={id + "-heading"} inert aria-hidden="true">
        <div className="contact-copy">
          <h2 id={id + "-heading"} aria-label={contact.headline}>
            {line(words.slice(0, -2))} {line(words.slice(-2))}
          </h2>
          <ul className="contact-index">
            <li>
              <span className="contact-rule" />
              <button type="button" data-face={home ? "(^_^)" : "(^o^)"} aria-label={"Copy " + contact.email} onClick={copy}>
                <span className="contact-label">Email</span>
                <span className="contact-value" ref={address}>{contact.email}</span>
                <Arrow kind="copy" />
              </button>
              <span ref={status} className="sr-only" aria-live="polite" />
            </li>
            {links.map(({ label, value, href }) => (
              <li key={label}>
                <span className="contact-rule" />
                <a data-face="(^o^)" href={href} target="_blank" rel="noopener noreferrer">
                  <span className="contact-label">{label}</span>
                  <span className="contact-value">{value}</span>
                  <Arrow kind="external" />
                </a>
              </li>
            ))}
            <li>
              <span className="contact-rule" />
              <button type="button" data-face="(^o^)" onClick={onBackToTop}>
                <span className="contact-label">Top</span>
                <span className="contact-value">Back to top</span>
                <Arrow kind="top" />
              </button>
              <span className="contact-rule last" />
            </li>
          </ul>
        </div>
        <footer>
          <span>© 2026 Portfolio</span>
          <span>Design and code by {contact.builtBy}</span>
        </footer>
      </section>
    </>
  );
}
