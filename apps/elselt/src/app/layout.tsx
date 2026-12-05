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
  title: `Сургалтад бүртгүүлэх | ${ACADEMY.name}`,
  description: `${ACADEMY.nameMn}: англи хэлийг анхан шатнаас IELTS хүртэл 6 сард. Нэр, утсаа үлдээгээд бүртгүүлээрэй.`,
};

export const viewport: Viewport = {
  themeColor: "#f4f7ff",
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
