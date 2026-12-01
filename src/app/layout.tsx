import type { Metadata } from "next";
import { Big_Shoulders, Big_Shoulders_Stencil, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/layout/site-footer";
import { splashScript } from "@/components/layout/splash-screen";
import { SiteNav } from "@/components/layout/site-nav";
import { OpsDesk } from "@/features/copilot/components/ops-desk";

// Monsoon Slate type: Plex for body and data, Big Shoulders for headlines and the wordmark.
const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const bigShoulders = Big_Shoulders({
  variable: "--font-big-shoulders",
  subsets: ["latin"],
  axes: ["opsz"],
  adjustFontFallback: false, // Next has no metrics for this face; the CSS stacks name fallbacks
});

const bigShouldersStencil = Big_Shoulders_Stencil({
  variable: "--font-bs-stencil",
  subsets: ["latin"],
  axes: ["opsz"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Clarix",
  description: "Relief teams, volunteers and donors, connected to people in need. Disaster-relief coordination for Malaysia, with every donation recorded on blockchain.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning // next-themes sets the theme class before React hydrates
      className={`${plexSans.variable} ${plexMono.variable} ${bigShoulders.variable} ${bigShouldersStencil.variable} h-full antialiased`}
    >
      <head>
        {/* Before the first paint: hide the landing splash if it was already shown this session. */}
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>
          {/* SiteNav reads the path, which is only known at request time on dynamic routes */}
          <Suspense>
            <SiteNav />
          </Suspense>
          {/* At least one full screen tall, so the footer always starts below the fold on short pages. */}
          <div className="flex min-h-dvh flex-col">{children}</div>
          <Suspense>
            <SiteFooter />
          </Suspense>
          {/* The copilot desk, docked bottom right on signed-in pages; it reads the path too */}
          <Suspense>
            <OpsDesk />
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
