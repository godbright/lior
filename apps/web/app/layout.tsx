import "@fontsource-variable/nunito";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { SearchBox } from "@/components/search-box";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavLinks } from "@/components/nav-links";
import { askEnabled } from "@/lib/ai/providers";

export const metadata: Metadata = { title: "Lior", description: "What your coding agent did, and why." };

export default async function Layout({ children }: { children: ReactNode }) {
  const saved = (await cookies()).get("theme")?.value;
  const theme = saved === "light" || saved === "dark" ? saved : undefined;
  return (
    <html lang="en" data-theme={theme}>
      <body className="text-[15px] leading-relaxed">
        <header className="border-b border-border bg-surface">
          <nav aria-label="Portal" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-5 pt-2 lg:gap-x-8 lg:py-1.5">
            {/* Raised so the letters, not the antennae, sit level with the menu. */}
            <Link href="/" className="relative -top-[3px] shrink-0"><Logo /></Link>
            <NavLinks ask={askEnabled()} />
            <div className="min-w-0 flex-1 lg:ml-auto lg:w-64 lg:flex-none">
              <Suspense>
                <SearchBox />
              </Suspense>
            </div>
            <ThemeToggle />
          </nav>
        </header>
        <div className="mx-auto max-w-6xl px-5 py-8">{children}</div>
      </body>
    </html>
  );
}
