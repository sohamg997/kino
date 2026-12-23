import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "KINO — Spoiler-Locked Second-Screen Companion",
  description:
    "A minimal, 35mm editorial watch-along companion for films, series, and anime. Strictly locked to your exact timestamp with zero spoilers.",
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="font-sans bg-[#0A0A0A] text-[#F2ECE4] antialiased relative overflow-hidden h-[100dvh]">
        {/* Ambient screening-room vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 kino-vignette"
        />

        {/* Main single-screen application shell */}
        <div className="relative z-10 h-[100dvh] w-full flex flex-col">
          {children}
        </div>

        {/* Fixed 3% SVG analog film-grain overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 kino-grain"
        />
      </body>
    </html>
  );
}
