import { RouteLink } from "./RouteLink";
import { SplitRoll } from "./SplitRoll";
import { useEffect, type RefObject } from "react";
import { site } from "../data/site";
import { setTheme } from "../lib/views";
import "../styles/pageHeader.css";

const destinations = {
  home: { title: "Home", note: "start" },
  about: { title: "About", note: "story" },
  work: { title: "Work", note: "selected" },
  contact: { title: "Contact", note: "hello" },
};
export type Destination = keyof typeof destinations;

type HeaderProps = {
  page: "about" | "work";
  current: Destination;
  menu: RefObject<HTMLDialogElement | null>;
  navigate: (to: Destination) => void;
  onMenuOpen?: () => void;
  onMenuClose: () => void;
};

export function PageHeader({ page, current, menu, navigate, onMenuOpen, onMenuClose }: HeaderProps) {
  const id = page + "-menu";
  useEffect(() => {
    const desktop = matchMedia("(min-width: 768px)");
    const close = () => menu.current?.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [menu]);

  function links(mobile: boolean) {
    const order: Destination[] = mobile ? ["home", "work", "about", "contact"] : ["home", "about", "work", "contact"];
    return <nav aria-label="Main">
      {order.map((to, index) => (
        <RouteLink key={to} href={to === "home" ? "/" : to === "contact" ? (page === "about" ? "/about#contact" : "/#contact") : "/" + to}
          navigate={() => { menu.current?.close(); navigate(to); }}
          aria-label={destinations[to].title}
          aria-current={current === to ? "location" : undefined}>
          {mobile && current === to && <small aria-hidden="true">{destinations[to].note}</small>}
          {mobile ? destinations[to].title : <SplitRoll text={destinations[to].title} />}
          {!mobile && index < order.length - 1 && <span aria-hidden="true">,</span>}
        </RouteLink>
      ))}
    </nav>;
  }

  return <header className="page-nav" data-current={current}>
    {links(false)}
    <button type="button" aria-label="Menu" aria-haspopup="dialog" aria-controls={id} onClick={() => {
      onMenuOpen?.();
      menu.current!.showModal();
      setTheme("#0a8fd8");
    }}><SplitRoll text="Menu" /></button>
    <dialog id={id} className="page-menu" ref={menu} aria-label="Menu"
      onKeyDown={event => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.close();
      }}
      onCancel={event => event.stopPropagation()}
      onClose={event => {
        if (!event.currentTarget.open) onMenuClose();
      }}>
      <div className="menu-shutter" />
      <div className="menu-head">
        <span>{site.about.name}</span>
        <button type="button" aria-label="Close" onClick={() => menu.current!.close()}>
          <SplitRoll text="Close" />
        </button>
      </div>
      {links(true)}
    </dialog>
  </header>;
}
