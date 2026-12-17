import { site } from "../data/site";
import { LetterFlip } from "./LetterFlip";

export function HeroName() {
  const words = site.name.split(" ");
  return (
    <section className="panel hero" id="home" aria-label="Home">
      <div className="hero-center">
        <h1 aria-label={site.name}>
          <span className="greeting">
            {Array.from("Hi, I am").map((c, i) => (
              <span style={{ animationDelay: i * 30 + "ms" }} key={i}>
                {c}
              </span>
            ))}
          </span>
          <span className="name">
            {words.map((word, w) => (
              <span className="word" key={word}>
                {Array.from(word).map((c, i) => (
                  <span
                    className="rise"
                    key={i}
                    style={{ animationDelay: (7 + w * 5 + i) * 30 + "ms" }}
                  >
                    <LetterFlip
                      letter={c}
                      position={words.slice(0, w).join("").length + i}
                    />
                  </span>
                ))}
                {w === 2 && "."}
              </span>
            ))}
          </span>
        </h1>

      </div>
    </section>
  );
}
