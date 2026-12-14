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

export const metadata: Metadata = { title: "Lior", description: "What your coding agent did, and why." };

export default async function Layout({ children }: { children: ReactNode }) {
  const saved = (await cookies()).get("theme")?.value;
  const theme = saved === "light" || saved === "dark" ? saved : undefined;
  return (
    <html lang="en" data-theme={theme}>
      <body className="text-[15px] leading-relaxed">
        <header className="border-b border-border bg-surface">
          <nav aria-label="Portal" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
            <Link href="/"><Logo /></Link>
            <Link href="/" className="font-semibold text-muted">Recent changes</Link>
            <Link href="/features" className="font-semibold text-muted">Feature map</Link>
            <Link href="/review" className="font-semibold text-muted">Needs review</Link>
            <Link href="/settings" className="font-semibold text-muted">Settings</Link>
            <div className="order-last w-full sm:order-none sm:ml-auto sm:w-64">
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
