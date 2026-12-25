"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Keeps the static header right after client-side navigation and sign-in. */
export function NavSync({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  useEffect(() => {
    document.documentElement.toggleAttribute("data-member", signedIn);
  }, [signedIn]);
  useEffect(() => {
    const section = "/" + (path.split("/")[1] ?? "");
    const at = section === "/c" ? "/explore" : section === "/settings" || section === "/members" ? "/me" : section;
    for (const link of document.querySelectorAll<HTMLElement>("[data-nav]")) {
      if (link.dataset.nav === at) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    for (const menu of document.querySelectorAll("details.menu[open]")) menu.removeAttribute("open");
  }, [path]);
  return null;
}
