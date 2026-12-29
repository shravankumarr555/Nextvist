import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NextVisit Scanner",
  manifest: "/scan-manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "NextVisit Scanner",
  },
};

export default function ScanLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
