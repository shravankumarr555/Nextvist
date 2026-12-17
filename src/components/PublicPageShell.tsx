import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";
import { PublicFooter } from "@/components/PublicFooter";

interface PublicPageShellProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function PublicPageShell({
  eyebrow,
  title,
  subtitle,
  children,
}: PublicPageShellProps) {
  return (
    <div className="relative min-h-screen flex flex-col bg-[#EFECE6] text-[#1C1917]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="warm-paper-dots absolute inset-0 opacity-60" />
        <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#F4F2ED]/90 blur-3xl" />
        <div className="absolute right-0 top-24 h-72 w-72 rounded-full bg-[#A3E635]/15 blur-3xl" />
      </div>

      <Navbar variant="warm" />

      <main className="relative mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <header className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-[#F4F2ED] px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#1C1917]">
            <span className="h-2 w-2 rounded-full bg-[#A3E635] ring-1 ring-black/20" />
            {eyebrow}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#1C1917] sm:text-5xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-4 text-base leading-relaxed text-[#44403C] sm:text-lg">
              {subtitle}
            </p>
          ) : null}
        </header>

        <div className="mt-10">{children}</div>
      </main>

      <PublicFooter />
    </div>
  );
}
