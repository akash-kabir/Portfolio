export type View = "home" | "about";
export const directAbout = document.documentElement.classList.contains("direct-about");
export const views = {
  view: (directAbout ? "about" : "home") as View,
  phase: "idle" as "idle" | "entering" | "leaving",
  paused: directAbout,
  c: 0,
  homeColor: "",
};

let theme: HTMLMetaElement | undefined;
export function setTheme(color: string) {
  if (!color) {
    theme?.remove();
    theme = undefined;
    return;
  }
  if (!theme) {
    theme = document.createElement("meta");
    theme.name = "theme-color";
    document.head.append(theme);
  }
  if (theme.content !== color) theme.content = color;
}

if (import.meta.env.DEV) {
  Object.defineProperty(window, "__about", {
    configurable: true,
    get: () => ({ view: views.view, phase: views.phase, c: views.c }),
  });
}
