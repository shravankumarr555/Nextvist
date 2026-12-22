import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getSiteUrl } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export function generateMetadata(): Metadata {
  const siteUrl = getSiteUrl();

  return {
    metadataBase: new URL(siteUrl),
    title: "NextVisit — Digital loyalty cards in two minutes",
    description:
      "Digital loyalty cards in two minutes. Launch Apple Wallet & Google Wallet loyalty cards with zero app downloads.",
    manifest: "/manifest.json",
    icons: {
      icon: "/icon-192.png",
      apple: "/icon-192.png",
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: "NextVisit",
    },
    alternates: {
      canonical: "/",
    },
    openGraph: {
      title: "NextVisit — Digital loyalty cards in two minutes",
      description:
        "Digital loyalty cards in two minutes. Launch Apple Wallet & Google Wallet loyalty cards with zero app downloads.",
      url: siteUrl,
      siteName: "NextVisit",
      type: "website",
    },
  };
}

export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#E6E3DD] text-[#18181B]">
        {children}
      </body>
    </html>
  );
}
