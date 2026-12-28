import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AttributionCapture } from "@/components/attribution";
import { MetaPixel } from "@/components/meta-pixel";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bloomia | Your Personalized 6-Week Plan for Perimenopause",
  description:
    "Get a personalized 6-week plan to help you navigate perimenopause and menopause, one priority at a time.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/type/body.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/type/editorial.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* A buyer's private pages carry her link's token in the address: never counted */}
        <script
          async
          data-ignore-pages="/extras/*,/program/*,/plan/*,/protocol/*"
          src="https://scripts.simpleanalyticscdn.com/latest.js"
        />
      </head>
      <body>
        <AttributionCapture />
        {children}
        <MetaPixel />
      </body>
    </html>
  );
}
