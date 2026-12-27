import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AttributionCapture } from "@/components/attribution";
import { MetaPixel } from "@/components/meta-pixel";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bloomia — Your Personalized Menopause Management Protocol",
  description:
    "A $27 AI-generated, deeply personalized menopause management protocol delivered to your inbox.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/type/body.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/type/editorial.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script async src="https://scripts.simpleanalyticscdn.com/latest.js" />
      </head>
      <body>
        <AttributionCapture />
        {children}
        <MetaPixel />
      </body>
    </html>
  );
}
