"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DEVELOPER_GITHUB as GITHUB, SITE_PAGES } from "./site-pages";

// The same pinned contract the Transparency check reads (public, not a secret).
const CONTRACT =
  process.env.NEXT_PUBLIC_ANCHOR_CONTRACT ||
  "0xCB042b9Ef8C4A9b3DdF49EC6F825462FDD8f6bd0";

// The same pages as the top nav, from the one shared list.
const EXPLORE = SITE_PAGES;

const heading =
  "font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase";
const link =
  "w-fit text-sm text-foreground no-underline underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Site-wide footer: pages, the on-chain contract and the project credits. The landing page has its own. */
export function SiteFooter() {
  const pathname = usePathname();
  if (pathname === "/") return null;

  return (
    <footer className="mt-auto border-t border-border bg-muted print:hidden">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 pt-12 pb-7 sm:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
          <div className="grid content-start gap-3">
            <span className="font-stencil text-4xl leading-none font-extrabold tracking-[0.08em] text-foreground">
              CLARIX
            </span>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Disaster-relief coordination for Malaysia, with every donation and
              decision recorded on blockchain.
            </p>
          </div>
          <nav aria-label="Explore" className="grid content-start gap-2.5">
            <span className={heading}>Explore</span>
            {EXPLORE.map((page) => (
              <Link key={page.href} href={page.href} className={link}>
                {page.label}
              </Link>
            ))}
          </nav>
          <nav aria-label="On chain" className="grid content-start gap-2.5">
            <span className={heading}>On chain</span>
            <a
              href={`https://sepolia.etherscan.io/address/${CONTRACT}`}
              target="_blank"
              rel="noreferrer"
              className={link}
            >
              ClarixAnchor contract ↗
            </a>
            <span className="text-sm text-muted-foreground">
              Sepolia testnet
            </span>
          </nav>
          <nav aria-label="Project" className="grid content-start gap-2.5">
            <span className={heading}>Developer</span>
            <a
              href={GITHUB}
              target="_blank"
              rel="noreferrer"
              className={`${link} inline-flex items-center gap-2`}
            >
              <svg
                viewBox="0 0 24 24"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
              </svg>
              github.com/sirius-04
            </a>
          </nav>
        </div>
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-border pt-4 text-[13px] text-muted-foreground">
          <span>
            Final-year project · Asia Pacific University of Technology &amp;
            Innovation (APU)
          </span>
          <span>© 2026 Clarix</span>
        </div>
      </div>
    </footer>
  );
}
