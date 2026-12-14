"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export function SearchBox() {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().get("q") ?? "";

  // "/" jumps to the box from anywhere that is not already taking text.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (target.matches("input, textarea, select") || target.isContentEditable) return;
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form action="/search" role="search" className="relative">
      <input
        // Remounts when the address changes, so the box shows the current query.
        key={query}
        ref={input}
        type="search"
        name="q"
        defaultValue={query}
        maxLength={200}
        placeholder="Search docs, files, tags"
        aria-label="Search docs, files and tags"
        className="input w-full py-1.5 pr-8 text-sm"
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          event.currentTarget.value = "";
          event.currentTarget.blur();
          if (pathname === "/search") router.push("/");
        }}
      />
      {!query && (
        <kbd aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-border px-1.5 font-mono text-xs text-muted">
          /
        </kbd>
      )}
    </form>
  );
}
