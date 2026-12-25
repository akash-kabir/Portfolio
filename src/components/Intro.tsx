import { site } from "../data/site";

export function Intro({ open, preload }: { open: () => void; preload: () => void }) {
  return (
    <section className="panel intro" id="intro">

      <div className="intro-lift"><div className="intro-copy">
        <h2>{site.introOpener}</h2>
        <p>
          {site.intro.split(/(?<=India\.) /).map((line) => (
            <span className="mask" key={line}>
              <span>{line}</span>
            </span>
          ))}
        </p>
        <div className="intro-links">
          <a href={site.aboutUrl} data-face="(^o^)" onPointerEnter={preload} onFocus={preload}
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              open();
            }}>Get to know more about me →</a>
        </div>
      </div></div>
    </section>
  );
}
