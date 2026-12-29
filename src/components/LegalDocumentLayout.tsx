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
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] px-5 py-3.5 text-xs font-medium text-[#4B5563]">
        <span>
          <strong className="text-[#111827]">Operator:</strong>{" "}
          {COMPLIANCE_INFO.operatedBy}
        </span>
        <span>
          <strong className="text-[#111827]">Last Updated:</strong>{" "}
          {COMPLIANCE_INFO.lastUpdated}
        </span>
      </div>

      <div className="space-y-5">
        {sections.map((section, index) => (
          <section
            key={section.id}
            id={section.id}
            className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs sm:p-8"
          >
            <h2 className="flex items-baseline gap-3 text-xl font-extrabold tracking-tight text-[#111827]">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F0FDFA] font-mono text-xs font-bold text-[#0F766E] ring-1 ring-[#0F766E]/20">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{section.title}</span>
            </h2>
            <div className="mt-3.5 space-y-3 text-sm leading-relaxed text-[#4B5563] sm:text-base">
              {section.content}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">
            Questions or Requests?
          </p>
          <p className="mt-1 text-sm text-[#4B5563]">
            Reach out to {COMPLIANCE_INFO.proprietorName} at{" "}
            <a
              href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
              className="font-semibold text-[#111827] underline underline-offset-4 hover:text-[#0F766E]"
            >
              {COMPLIANCE_INFO.supportEmail}
            </a>{" "}
            or call {COMPLIANCE_INFO.supportPhone}.
          </p>
        </div>
        <Link
          href="/contact"
          className="inline-flex items-center rounded-full bg-[#0F766E] px-5 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#115E59]"
        >
          Contact Support
        </Link>
      </div>
    </PublicPageShell>
  );
}
