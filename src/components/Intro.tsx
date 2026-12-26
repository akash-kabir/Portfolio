import { RouteLink } from "./RouteLink";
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
          <RouteLink href={site.aboutUrl} data-face="(^o^)" onPointerEnter={preload} onFocus={preload}
            navigate={open}>Get to know more about me →</RouteLink>
        </div>
      </div></div>
    </section>
  );
}
