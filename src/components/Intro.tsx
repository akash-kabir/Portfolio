import { site } from "../data/site";

export function Intro() {
  return (
    <section className="panel intro" id="about">

      <div className="intro-copy">
        <h2>{site.introOpener}</h2>
        <p>
          {site.intro.split(/(?<=India\.) /).map((line) => (
            <span className="mask" key={line}>
              <span>{line}</span>
            </span>
          ))}
        </p>
        <div className="intro-links">
          <a href={site.aboutUrl}>Get to know more about me →</a>
        </div>
      </div>
    </section>
  );
}
