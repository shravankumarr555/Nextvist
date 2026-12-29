import type { Metadata } from "next";
import {
  LegalDocumentLayout,
  type LegalSection,
} from "@/components/LegalDocumentLayout";
import { COMPLIANCE_INFO } from "@/lib/compliance";

export const metadata: Metadata = {
  title: "Privacy Policy — NextVisit",
  description:
    "Privacy Policy explaining how NextVisit collects, uses, and protects merchant and customer data in compliance with India's DPDPA.",
};

export const dynamic = "force-dynamic";

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: "information-collected",
    title: "Information Collected",
    content: (
      <>
        <p>
          We collect only the information needed to operate your digital loyalty
          program and manage merchant subscriptions:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-[#111827]">Merchant Information:</strong>{" "}
            owner name, business name, business address, email address, phone
            number, brand settings, and subscription status.
          </li>
          <li>
            <strong className="text-[#111827]">End-Customer Information:</strong>{" "}
            customer name, phone number or email address (as configured by the
            merchant), current stamp count, reward redemptions, and visit
            history.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "how-we-use-data",
    title: "How We Use Data",
    content: (
      <p>
        Information collected through NextVisit is used strictly to generate and
        update Apple Wallet and Google Wallet loyalty passes, track customer
        stamps and reward redemptions, deliver merchant-configured lock-screen
        reminders and birthday/win-back notifications, process subscription
        billing, and provide customer support. We do not sell merchant or
        end-customer personal data to third-party data brokers.
      </p>
    ),
  },
  {
    id: "payment-security",
    title: "Payment Security",
    content: (
      <p>
        All subscription payments are processed securely by Razorpay in
        accordance with applicable PCI-DSS and RBI security standards. NextVisit
        never stores raw credit or debit card numbers, CVVs, or UPI PINs on
        our servers.
      </p>
    ),
  },
  {
    id: "data-rights-dpdpa",
    title: "Data Rights (DPDPA, India)",
    content: (
      <p>
        In accordance with India&apos;s Digital Personal Data Protection Act
        (DPDPA), merchants and end-customers may request access to, correction
        of, or deletion of their personal data at any time by emailing our
        support address at{" "}
        <a
          href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
          className="font-semibold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
        >
          {COMPLIANCE_INFO.supportEmail}
        </a>
        . Valid requests are verified and processed promptly.
      </p>
    ),
  },
  {
    id: "grievance-officer",
    title: "Grievance Officer",
    content: (
      <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FA] p-4 text-sm text-[#111827]">
        <p className="font-bold">
          Grievance Officer: {COMPLIANCE_INFO.proprietorName}
        </p>
        <p className="mt-1">Entity: {COMPLIANCE_INFO.operatedBy}</p>
        <p className="mt-1">
          Email:{" "}
          <a
            href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
            className="font-semibold underline underline-offset-4"
          >
            {COMPLIANCE_INFO.supportEmail}
          </a>
        </p>
        <p className="mt-1">
          Phone / WhatsApp:{" "}
          <a
            href={COMPLIANCE_INFO.supportPhoneHref}
            className="font-semibold underline underline-offset-4"
          >
            {COMPLIANCE_INFO.supportPhone}
          </a>
        </p>
        <p className="mt-1">Address: {COMPLIANCE_INFO.address}</p>
      </div>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalDocumentLayout
      eyebrow="Privacy Policy"
      title="Privacy Policy"
      subtitle="How NextVisit collects, processes, and safeguards merchant and customer loyalty data."
      sections={PRIVACY_SECTIONS}
    />
  );
}
