import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Tiro_Devanagari_Sanskrit } from "next/font/google";
import type { ReactNode } from "react";
import { Shell } from "@/components/ui/shell";
import { memberHint } from "@/lib/supabase/env";
import "./globals.css";

// Served from this site. Only the Latin files are preloaded; the browser fetches the
// Devanagari files when a page contains Devanagari text.
const tiro = Tiro_Devanagari_Sanskrit({ weight: "400", subsets: ["latin"], variable: "--font-tiro", display: "swap" });
const anek = Anek_Devanagari({ subsets: ["latin"], variable: "--font-anek", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Bodh: a research network rooted in Nepal", template: "%s | Bodh" },
  description: "Share ideas, unfinished work and open questions. Find people to work with. No account needed to read.",
};
export const viewport: Viewport = { themeColor: "#f6f0e1" };

const hint = `if(document.cookie.includes("${memberHint}=1"))document.documentElement.setAttribute("data-member","")`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${tiro.variable} ${anek.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: hint }} />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
