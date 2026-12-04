import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Montserrat } from "next/font/google";
import "./globals.css";

// Inter with Cyrillic, self-hosted by next/font (no request to Google at runtime).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["cyrillic", "latin"],
  display: "swap",
  axes: ["opsz"],
});

// Only teachers' pages use it (--font-sans in globals.css), so it is fetched when first needed.
const montserrat = Montserrat({
  variable: "--font-montserrat",
  display: "swap",
  preload: false,
});

// The engineer's console, the same way.
const hud = JetBrains_Mono({
  variable: "--font-hud",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "EAM ERP",
    template: "%s | EAM ERP",
  },
  description: "Монголын Англи Хэлний Академийн сургалтын удирдлагын систем",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="mn" className={`${inter.variable} ${montserrat.variable} ${hud.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
