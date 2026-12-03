import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ACADEMY } from "@/lib/academy";
import "./globals.css";

// Inter with Cyrillic (Ө and Ү are in cyrillic-ext), self-hosted by next/font (no request to Google at runtime).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["cyrillic", "cyrillic-ext", "latin"],
  display: "swap",
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: {
    default: ACADEMY.name,
    template: `%s | ${ACADEMY.name}`,
  },
  description: "Монголын Англи Хэлний Академийн сурагчийн платформ",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="mn" className={`${inter.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
