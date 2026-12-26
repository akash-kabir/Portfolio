import type { ComponentProps } from "react";

// Keep real destinations for copying links and opening a new tab.
export function RouteLink({ navigate, ...props }: ComponentProps<"a"> & { navigate: () => void }) {
  return <a {...props} onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate();
  }} />;
}
