import type { Metadata } from "next";
import { Building2, Clock, Globe, Mail, MapPin, Phone } from "lucide-react";
import { PublicPageShell } from "@/components/PublicPageShell";
import { ContactFormClient } from "@/components/ContactFormClient";
import { COMPLIANCE_INFO } from "@/lib/compliance";

export const metadata: Metadata = {
  title: "Contact Us — NextVisit",
  description:
    "Contact NextVisit (Operated by Shravan Kumar R) for merchant onboarding, Razorpay billing support, and customer inquiries.",
};

export const dynamic = "force-dynamic";

export default function ContactPage() {
  return (
    <PublicPageShell
      eyebrow="Contact Us"
      title="Contact Us"
      subtitle="Reach our team directly for merchant onboarding, billing assistance, or compliance inquiries."
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* Verifiable Merchant Details */}
        <section className="rounded-3xl border border-[#E5E7EB] bg-[#FFFFFF] p-7 shadow-xs sm:p-8">
          <h2 className="text-xl font-extrabold text-[#111827]">
            Merchant &amp; Support Details
          </h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            Direct contact details for NextVisit support and grievance
            resolution.
          </p>

          <dl className="mt-6 space-y-5">
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/20 bg-[#F0FDFA] text-[#0F766E]">
                <Building2 className="h-4 w-4" />
              </span>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Business Name
                </dt>
                <dd className="mt-0.5 text-sm font-bold text-[#111827]">
                  {COMPLIANCE_INFO.brandName} (Proprietor:{" "}
                  {COMPLIANCE_INFO.proprietorName})
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/20 bg-[#F0FDFA] text-[#0F766E]">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Registered Address
                </dt>
                <dd className="mt-0.5 text-sm font-medium leading-relaxed text-[#111827]">
                  {COMPLIANCE_INFO.address}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/20 bg-[#F0FDFA] text-[#0F766E]">
                <Globe className="h-4 w-4" />
              </span>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Website
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#111827]">
                  <a
                    href={COMPLIANCE_INFO.websiteUrl}
                    className="underline underline-offset-4 hover:text-[#0F766E]"
                  >
                    {COMPLIANCE_INFO.websiteUrl}
                  </a>
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/20 bg-[#F0FDFA] text-[#0F766E]">
                <Mail className="h-4 w-4" />
              </span>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Support Email
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#111827]">
                  <a
                    href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
                    className="underline underline-offset-4 hover:text-[#0F766E]"
                  >
                    {COMPLIANCE_INFO.supportEmail}
                  </a>
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/20 bg-[#F0FDFA] text-[#0F766E]">
                <Phone className="h-4 w-4" />
              </span>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Phone / WhatsApp
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#111827]">
                  <a
                    href={COMPLIANCE_INFO.supportPhoneHref}
                    className="underline underline-offset-4 hover:text-[#0F766E]"
                  >
                    {COMPLIANCE_INFO.supportPhone}
                  </a>
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#0F766E]/20 bg-[#F0FDFA] text-[#0F766E]">
                <Clock className="h-4 w-4" />
              </span>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                  Support Hours
                </dt>
                <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                  {COMPLIANCE_INFO.supportHours}
                </dd>
              </div>
            </div>
          </dl>
        </section>

        {/* Inquiry Form */}
        <ContactFormClient />
      </div>
    </PublicPageShell>
  );
}
