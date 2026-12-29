import Link from "next/link";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import {
  COMPLIANCE_INFO,
  COMPLIANCE_LINKS,
  PRODUCT_LINKS,
} from "@/lib/compliance";

export function PublicFooter() {
  return (
    <footer className="no-print border-t border-[#6B587C]/40 bg-[#231F27] text-[#F8F7FA]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.35fr_1fr_0.85fr]">
          {/* Brand & Merchant Identity */}
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-85"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F3BF4C] text-xs font-extrabold tracking-tight text-[#2C2830]">
                NV
              </span>
              <span className="text-base font-extrabold tracking-tight text-[#F8F7FA]">
                {COMPLIANCE_INFO.brandName}
              </span>
            </Link>

            <p className="mt-3 text-sm font-bold text-[#F8F7FA]">
              {COMPLIANCE_INFO.operatedBy}
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#C5BCD0]">
              Digital Apple Wallet and Google Wallet loyalty cards for Indian
              cafes, salons, bakeries, and local retail stores.
            </p>

            <div className="mt-4 space-y-2 text-xs text-[#C5BCD0]">
              <p className="flex items-start gap-2 leading-relaxed">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F3BF4C]" />
                <span>{COMPLIANCE_INFO.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#F3BF4C]" />
                <a
                  href={`mailto:${COMPLIANCE_INFO.supportEmail}`}
                  className="font-medium underline-offset-2 hover:text-[#F8F7FA] hover:underline"
                >
                  {COMPLIANCE_INFO.supportEmail}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Globe className="h-3.5 w-3.5 shrink-0 text-[#F3BF4C]" />
                <a
                  href={COMPLIANCE_INFO.websiteUrl}
                  className="font-medium underline-offset-2 hover:text-[#F8F7FA] hover:underline"
                >
                  {COMPLIANCE_INFO.websiteUrl}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#F3BF4C]" />
                <a
                  href={COMPLIANCE_INFO.supportPhoneHref}
                  className="font-medium underline-offset-2 hover:text-[#F8F7FA] hover:underline"
                >
                  {COMPLIANCE_INFO.supportPhone} (Phone / WhatsApp)
                </a>
              </p>
            </div>
          </div>

          {/* Company & Compliance Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#C5BCD0]">
              Company & Policies
            </h3>
            <ul className="mt-4 grid grid-cols-1 gap-2.5 text-sm font-medium text-[#F8F7FA]">
              {COMPLIANCE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="transition-colors hover:text-[#F3BF4C] hover:underline underline-offset-4"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Product Quick Links */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#C5BCD0]">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm font-medium text-[#F8F7FA]">
              {PRODUCT_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="transition-colors hover:text-[#F3BF4C] hover:underline underline-offset-4"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-2xl border border-[#6B587C]/50 bg-[#6B587C]/30 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F3BF4C]">
                Support Hours
              </p>
              <p className="mt-1 text-xs font-semibold text-[#F8F7FA]">
                {COMPLIANCE_INFO.supportHours}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#6B587C]/35 pt-6 text-xs text-[#C5BCD0] sm:flex-row sm:items-center">
          <span>
            © {new Date().getFullYear()} {COMPLIANCE_INFO.operatedBy}. All
            rights reserved.
          </span>
          <span>Payments in INR securely powered by Razorpay.</span>
        </div>
      </div>
    </footer>
  );
}
