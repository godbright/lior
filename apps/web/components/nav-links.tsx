"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ ask }: { ask: boolean }) {
  const path = usePathname();
  const links = [
    // A session page is opened from the timeline, so it counts as part of it.
    { href: "/", label: "Docs", active: path === "/" || path.startsWith("/sessions/") || path.startsWith("/library") },
    { href: "/features", label: "Feature map", active: path.startsWith("/features") },
    ...(ask ? [{ href: "/ask", label: "Ask the docs", active: path.startsWith("/ask") }] : []),
    { href: "/review", label: "To verify", active: path.startsWith("/review") },
    { href: "/settings", label: "Settings", active: path.startsWith("/settings") },
  ];
  return (
    <ul className="order-last flex w-full flex-wrap gap-x-6 lg:order-none lg:w-auto">
      {links.map(({ href, label, active }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative block py-2 font-semibold whitespace-nowrap after:absolute after:bottom-0 after:left-1/2 after:h-0.5 after:w-4 after:-translate-x-1/2 after:rounded-full ${active ? "text-heading after:bg-accent" : "text-muted hover:text-heading"}`}
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
