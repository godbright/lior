"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

/**
 * Brings in older docs as the end of the list comes into view. The count shown is kept in the
 * address, so going back from a doc returns to the same place. `href` is the longer list.
 */
export function LoadMore({ href }: { href?: string }) {
  const router = useRouter();
  const end = useRef<HTMLDivElement>(null);
  const [loading, start] = useTransition();
  const [deep, setDeep] = useState(false);

  useEffect(() => {
    const onScroll = () => setDeep(window.scrollY > window.innerHeight);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!href || loading || !end.current) return;
    // Start early, so reading is not interrupted.
    const watch = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && start(() => router.replace(href, { scroll: false })),
      { rootMargin: "600px" },
    );
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [href, loading, router]);

  return (
    <>
      <div ref={end} className="pl-7 text-sm text-muted">
        {href && (
          // Also a plain link, for when scripts have not run.
          <Link href={href} replace scroll={false} className="text-link underline">
            {loading ? "Loading older docs…" : "Load older docs"}
          </Link>
        )}
      </div>
      {deep && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
          className="fixed right-4 bottom-4 z-20 cursor-pointer rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold shadow-lg hover:bg-subtle"
        >
          ↑ Top
        </button>
      )}
    </>
  );
}
