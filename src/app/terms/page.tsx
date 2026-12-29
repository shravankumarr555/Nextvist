import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalDocumentLayout,
  type LegalSection,
} from "@/components/LegalDocumentLayout";
import { COMPLIANCE_INFO } from "@/lib/compliance";

export const metadata: Metadata = {
  title: "Terms & Conditions — NextVisit",
  description:
    "Terms and Conditions governing the use of NextVisit digital loyalty card software operated by Shravan Kumar R.",
};

export const dynamic = "force-dynamic";

const TERMS_SECTIONS: LegalSection[] = [
  {
    id: "acceptance-of-terms",
    title: "Acceptance of Terms",
    content: (
      <p>
        By accessing or using NextVisit (including our website, merchant
        dashboard, staff scanner, and digital wallet pass services), you agree
        to be bound by these Terms &amp; Conditions. These terms govern the use
        of {COMPLIANCE_INFO.operatedBy}. If you are accepting these terms on
        behalf of a business or store, you represent that you have authority to
        bind that business.
      </p>
    ),
  },
  {
    id: "service-description",
    title: "Service Description",
    content: (
      <p>
        NextVisit provides cloud-based digital loyalty pass software for
        merchants, enabling local businesses to create branded Apple Wallet and
        Google Wallet stamp cards, issue digital stamps via browser-based QR
        scanning, configure automated customer reminders, print counter QR
        posters, and collect customer feedback.
      </p>
    ),
  },
  {
    id: "subscriptions-and-billing",
    title: "Subscriptions & Billing",
    content: (
      <p>
        Paid plans and branch add-ons are billed in Indian Rupees (INR) through
        Razorpay, with support for UPI, debit cards, credit cards, and eligible
        netbanking instruments. Current subscription rates, introductory offers,
        and plan limits are clearly published on our{" "}
        <Link
          href="/pricing"
          className="font-semibold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
        >
          Pricing page
        </Link>
        . Cancellations and refunds are governed by our{" "}
        <Link
          href="/refund-policy"
          className="font-semibold text-[#0F766E] underline underline-offset-4 hover:text-[#115E59]"
        >
          Refund &amp; Cancellation Policy
        </Link>
        .
      </p>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use",
    content: (
      <p>
        Merchants may use NextVisit only for lawful commercial loyalty programs.
        You must not use the platform to send spam or unsolicited messages,
        promote illegal or prohibited products or services, publish misleading
        or fraudulent reward offers, or misuse, sell, or abuse customer contact
        data collected through your loyalty passes.
      </p>
    ),
  },
  {
    id: "account-termination-and-suspension",
    title: "Account Termination & Suspension",
    content: (
      <p>
        NextVisit reserves the right to suspend or terminate merchant accounts
        that violate these Terms &amp; Conditions, engage in fraudulent billing
        or chargeback abuse, compromise platform security, or remain unresponsive
        to legal or regulatory notices. Merchants may close their account or
        cancel paid plans at any time.
      </p>
    ),
  },
  {
    id: "intellectual-property",
    title: "Intellectual Property",
    content: (
      <p>
        All platform software, source code, user interface designs, templates,
        and NextVisit branding remain the exclusive intellectual property of
        NextVisit (Shravan Kumar R). Merchants retain full ownership of their
        uploaded shop logos, brand assets, promotional copy, and customer
        loyalty records.
      </p>
    ),
  },
  {
    id: "limitation-of-liability",
    title: "Limitation of Liability",
    content: (
      <p>
        NextVisit is provided on an &ldquo;as is&rdquo; and &ldquo;as
        available&rdquo; basis. To the maximum extent permitted under applicable
        law, NextVisit is not liable for indirect, incidental, or consequential
        damages, or third-party wallet/network outages. Our total aggregate
        liability for any claim arising from the service is capped at the total
        subscription fees paid by the merchant to NextVisit in the last 3
        months.
      </p>
    ),
  },
  {
    id: "governing-law-and-jurisdiction",
    title: "Governing Law & Jurisdiction",
    content: (
      <p>
        These Terms &amp; Conditions are governed by and construed in accordance
        with the laws of India. Any disputes arising out of or relating to
        NextVisit shall be subject to the exclusive jurisdiction of the
        competent courts in Bengaluru, Karnataka, India.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalDocumentLayout
      eyebrow="Terms & Conditions"
      title="Terms & Conditions"
      subtitle="The rules and conditions governing merchant and visitor use of the NextVisit loyalty platform."
      sections={TERMS_SECTIONS}
    />
  );
}
