import { PRODUCTION_SITE_URL } from "@/lib/site";

export const COMPLIANCE_INFO = {
  brandName: "NextVisit",
  proprietorName: "Shravan Kumar R",
  operatedBy: "NextVisit (Operated by Shravan Kumar R)",
  websiteUrl: PRODUCTION_SITE_URL,
  address:
    "Ganttiganahalli, Doddaballapura, BENGALURU RURAL, KARNATAKA - 561203, INDIA",
  supportEmail: "shravankumarr162@gmail.com",
  supportPhone: "7338373963",
  supportPhoneHref: "tel:+917338373963",
  supportHours: "Monday to Saturday, 10:00 AM – 7:00 PM IST",
  lastUpdated: "December 17, 2026",
} as const;

export const COMPLIANCE_LINKS = [
  { href: "/about", label: "About Us" },
  { href: "/pricing", label: "Pricing" },
  { href: "/contact", label: "Contact Us" },
  { href: "/terms", label: "Terms & Conditions" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/refund-policy", label: "Refund & Cancellation Policy" },
] as const;

export const PRODUCT_LINKS = [
  { href: "/start", label: "Create card" },
  { href: "/dashboard", label: "Merchant dashboard" },
  { href: "/scan", label: "Staff scanner" },
] as const;
