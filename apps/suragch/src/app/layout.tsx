import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { ACADEMY } from "@/lib/academy";
import "./globals.css";

// Onest with Cyrillic (Ө and Ү are in cyrillic-ext), self-hosted by next/font (no request to Google at runtime).
const onest = Onest({
  variable: "--font-onest",
  subsets: ["cyrillic", "cyrillic-ext", "latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: ACADEMY.name,
    template: `%s | ${ACADEMY.name}`,
  },
  description: "Монголын Англи Хэлний Академийн сурагчийн платформ",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "EAM", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="mn" className={`${onest.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
