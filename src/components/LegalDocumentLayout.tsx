import type { ReactNode } from "react";
import Link from "next/link";
import { COMPLIANCE_INFO } from "@/lib/compliance";
import { PublicPageShell } from "@/components/PublicPageShell";

export interface LegalSection {
  id: string;
  title: string;
  content: ReactNode;
}

interface LegalDocumentLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  sections: LegalSection[];
}

export function LegalDocumentLayout({
  eyebrow,
  title,
  subtitle,
  sections,
}: LegalDocumentLayoutProps) {
  return (
    <PublicPageShell eyebrow={eyebrow} title={title} subtitle={subtitle}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/10 bg-[#F4F2ED] px-5 py-3.5 text-xs font-medium text-[#44403C]">
        <span>
          <strong className="text-[#1C1917]">Operator:</strong>{" "}
          {COMPLIANCE_INFO.operatedBy}
        </span>
        <span>
          <strong className="text-[#1C1917]">Last Updated:</strong>{" "}
          {COMPLIANCE_INFO.lastUpdated}
        </span>
      </div>

      <div className="space-y-5">
        {sections.map((section, index) => (
          <section
            key={section.id}
            id={section.id}
            className="rounded-3xl border border-black/10 bg-[#F4F2ED] p-6 shadow-xs sm:p-8"
          >
            <h2 className="flex items-baseline gap-3 text-xl font-extrabold tracking-tight text-[#1C1917]">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1C1917] font-mono text-xs font-bold text-[#A3E635]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{section.title}</span>
            </h2>
            <div className="mt-3.5 space-y-3 text-sm leading-relaxed text-[#44403C] sm:text-base">
              {section.content}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-black/10 bg-[#1C1917] p-6 text-[#F4F2ED] sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#A3E635]">
            Questions or Requests?
          </p>
          <p className="mt-1 text-sm text-stone-300">
            Reach out to {COMPLIANCE_INFO.proprietorName} at{" "}
            <a
              href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
              className="font-semibold text-white underline underline-offset-4"
            >
              {COMPLIANCE_INFO.supportEmail}
            </a>{" "}
            or call {COMPLIANCE_INFO.supportPhone}.
          </p>
        </div>
        <Link
          href="/contact"
          className="inline-flex items-center rounded-full bg-[#A3E635] px-5 py-2.5 text-xs font-extrabold text-[#1C1917] transition-colors hover:bg-[#bef264]"
        >
          Contact Support
        </Link>
      </div>
    </PublicPageShell>
  );
}
