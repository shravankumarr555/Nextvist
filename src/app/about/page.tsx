import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Building2,
  MessageSquareHeart,
  QrCode,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { COMPLIANCE_INFO } from "@/lib/compliance";

export const metadata: Metadata = {
  title: "About Us — NextVisit",
  description:
    "NextVisit is a SaaS digital loyalty card platform operated by Shravan Kumar R for Indian cafes, salons, bakeries, barbershops, and retail stores.",
};

export const dynamic = "force-dynamic";

const HIGHLIGHTS = [
  {
    title: "Apple & Google Wallet Passes",
    description:
      "Merchants create branded stamp cards that customers save directly to Apple Wallet or Google Wallet—no separate app download required.",
    icon: Wallet,
  },
  {
    title: "Automated Lock-Screen Reminders",
    description:
      "Send timely lock-screen notifications on stamp updates, birthday treats, and win-back campaigns to bring regulars back.",
    icon: Bell,
  },
  {
    title: "Printable Counter QR Posters",
    description:
      "Generate ready-to-print counter QR stands and table tents so walk-in customers can join your loyalty program in seconds.",
    icon: QrCode,
  },
  {
    title: "Customer Feedback & Reviews",
    description:
      "Collect private feedback from unhappy visits and guide delighted regulars to leave verified Google reviews.",
    icon: MessageSquareHeart,
  },
];

export default function AboutPage() {
  return (
    <PublicPageShell
      eyebrow="About Us"
      title="About NextVisit"
      subtitle="Built to help Indian local businesses turn everyday walk-ins into loyal repeat customers."
    >
      <div className="space-y-8">
        <section className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-7 shadow-xs sm:p-9">
          <p className="text-base leading-relaxed text-[#111827] sm:text-lg">
            NextVisit is a software-as-a-service (SaaS) digital loyalty card
            platform built for Indian local businesses, including cafes, salons,
            barbershops, bakeries, and retail stores. Merchants can create
            branded Apple Wallet and Google Wallet stamp cards, send automated
            lock-screen reminders, generate printable counter QR posters, and
            collect customer feedback without requiring customers to download a
            separate app.
          </p>

          <div className="mt-6 grid gap-4 border-t border-[#E5E7EB] pt-6 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4">
              <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Legal / Proprietor Name
                </p>
                <p className="mt-1 text-sm font-extrabold text-[#111827]">
                  {COMPLIANCE_INFO.proprietorName} (operating as{" "}
                  {COMPLIANCE_INFO.brandName})
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0F766E]" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Registered Location
                </p>
                <p className="mt-1 text-xs font-semibold leading-relaxed text-[#111827]">
                  {COMPLIANCE_INFO.address}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-6 shadow-xs"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F0FDFA] text-[#0F766E] border border-[#0F766E]/20">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-[#111827]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                  {item.description}
                </p>
              </div>
            );
          })}
        </section>

        <section className="flex flex-col justify-between gap-5 rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-7 text-[#111827] shadow-xs sm:flex-row sm:items-center sm:p-9">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F766E]">
              Launch in Two Minutes
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#111827]">
              Ready to create your store’s digital stamp card?
            </h2>
            <p className="mt-1 text-sm text-[#4B5563]">
              Start free with your first 100 stamps, or review our transparent
              INR plans.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/pricing"
              className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-[#FFFFFF] px-5 py-3 text-xs font-extrabold text-[#111827] transition-colors hover:bg-[#F8F9FA]"
            >
              View Pricing
            </Link>
            <Link
              href="/start"
              className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-5 py-3 text-xs font-extrabold text-white transition-colors hover:bg-[#115E59]"
            >
              Create Your Card
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </div>
    </PublicPageShell>
  );
}
