import type { Metadata, Viewport } from "next";
import { Hind, Mona_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Shell } from "@/components/ui/shell";
import { memberHint } from "@/lib/supabase/env";
import "./globals.css";

// Served from this site. One Latin file covers every weight and width and is preloaded; the
// browser fetches the Devanagari file only when a page contains Devanagari text.
const mona = Mona_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-mona", display: "swap", adjustFontFallback: false });
const deva = Hind({ subsets: ["devanagari"], weight: ["400", "700"], variable: "--font-deva", display: "swap", preload: false, adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: "Bodh: a research network rooted in Nepal", template: "%s | Bodh" },
  description: "Share ideas, unfinished work and open questions. Find people to work with. No account needed to read.",
};
export const viewport: Viewport = { themeColor: "#17131f" };

const hint = `if(document.cookie.includes("${memberHint}=1"))document.documentElement.setAttribute("data-member","")`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${mona.variable} ${deva.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: hint }} />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
