import { useEffect, useRef } from "react";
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

export function ContactReveal({
  go,
  notify,
}: {
  go: (i: number) => void;
  notify: (s: string) => void;
}) {
  const address = useRef<HTMLSpanElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    const button = address.current!.closest("button")!;
    try {
      await navigator.clipboard.writeText(contact.email);
      button.classList.add("copied");
      status.current!.textContent = "Email address copied";
      notify("copied!");
    } catch {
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
      <canvas id="contact-orb" width="1024" height="1024" aria-hidden="true" />
      <div id="contact-sky" aria-hidden="true" />
      <canvas id="contact-clouds" aria-hidden="true" />
      <section className="contact" id="contact" aria-labelledby="contact-heading" inert aria-hidden="true">
        <div className="contact-copy">
          <h2 id="contact-heading" aria-label={contact.headline}>
            {line(words.slice(0, -2))} {line(words.slice(-2))}
          </h2>
          <ul className="contact-index">
            <li>
              <span className="contact-rule" />
              <button type="button" data-face="(^_^)" aria-label={"Copy " + contact.email} onClick={copy}>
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
              <button type="button" data-face="(^o^)" onClick={() => go(0)}>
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
