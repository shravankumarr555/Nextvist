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
    <div className="relative min-h-screen flex flex-col bg-[#2C2830] text-[#F8F7FA]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="warm-paper-dots absolute inset-0 opacity-60" />
        <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#6B587C]/25 blur-3xl" />
        <div className="absolute right-0 top-24 h-72 w-72 rounded-full bg-[#F3BF4C]/12 blur-3xl" />
      </div>

      <Navbar variant="dark" />

      <main className="relative mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <header className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#6B587C]/60 bg-[#6B587C]/30 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#F8F7FA]">
            <span className="h-2 w-2 rounded-full bg-[#F3BF4C]" />
            {eyebrow}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#F8F7FA] sm:text-5xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-4 text-base leading-relaxed text-[#C5BCD0] sm:text-lg">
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
