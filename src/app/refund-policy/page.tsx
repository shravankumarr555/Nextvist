import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalDocumentLayout,
  type LegalSection,
} from "@/components/LegalDocumentLayout";
import { COMPLIANCE_INFO } from "@/lib/compliance";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy — NextVisit",
  description:
    "Clear subscription cancellation terms, 7-day refund eligibility, and refund processing timelines for NextVisit.",
};

export const dynamic = "force-dynamic";

const REFUND_SECTIONS: LegalSection[] = [
  {
    id: "cancellation-policy",
    title: "Cancellation Policy",
    content: (
      <p>
        Merchants may cancel their monthly or yearly subscription at any time
        from{" "}
        <Link
          href="/dashboard/billing"
          className="font-semibold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
        >
          /dashboard/billing
        </Link>{" "}
        or by emailing our support address at{" "}
        <a
          href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
          className="font-semibold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
        >
          {COMPLIANCE_INFO.supportEmail}
        </a>
        . Upon cancellation, your paid access continues until the end of the
        current billing period with no future auto-debits.
      </p>
    ),
  },
  {
    id: "refund-eligibility",
    title: "Refund Eligibility",
    content: (
      <div className="space-y-3">
        <p>
          First-time paid subscribers may request a full refund within{" "}
          <strong className="text-[#111827]">7 calendar days</strong> of payment
          if fewer than{" "}
          <strong className="text-[#111827]">
            50 additional paid stamps
          </strong>{" "}
          have been issued during that billing cycle.
        </p>
        <p>
          Renewal payments and partial billing cycles are generally
          non-refundable unless caused by a duplicate charge or a verified
          technical billing error. To request a refund review, email{" "}
          <a
            href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
            className="font-semibold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
          >
            {COMPLIANCE_INFO.supportEmail}
          </a>{" "}
          with your registered account email and Razorpay payment reference ID.
        </p>
      </div>
    ),
  },
  {
    id: "refund-processing-timeline",
    title: "Refund Processing Timeline",
    content: (
      <p>
        Approved refunds are initiated within{" "}
        <strong className="text-[#111827]">2 business days</strong> of approval
        and are credited back to the original payment method (UPI, bank account,
        debit card, or credit card) within{" "}
        <strong className="text-[#111827]">5–7 business days</strong>, depending
        on your bank or payment provider&apos;s settlement schedule.
      </p>
    ),
  },
];

export default function RefundPolicyPage() {
  return (
    <LegalDocumentLayout
      eyebrow="Refund & Cancellation Policy"
      title="Refund & Cancellation Policy"
      subtitle="Transparent cancellation rules, 7-day first-time subscriber refund eligibility, and exact settlement timelines."
      sections={REFUND_SECTIONS}
    />
  );
}
