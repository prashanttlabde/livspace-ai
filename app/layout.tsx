import type { Metadata } from "next";
import { Inter, Noto_Sans_Devanagari, Noto_Serif, Noto_Serif_Devanagari } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const notoSerif = Noto_Serif({
  variable: "--font-noto-serif",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

// Devanagari fonts are only used when a Hindi glyph needs them (the browser falls back per character).
const notoSansDeva = Noto_Sans_Devanagari({ variable: "--font-noto-sans-deva", subsets: ["devanagari"], display: "swap" });
const notoSerifDeva = Noto_Serif_Devanagari({ variable: "--font-noto-serif-deva", subsets: ["devanagari"], display: "swap" });

export const metadata: Metadata = {
  title: "Clear Quote AI (student concept)",
  description:
    "A student concept for a clear interior quote. Sample prices. Not affiliated with Livspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${notoSerif.variable} ${notoSansDeva.variable} ${notoSerifDeva.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
