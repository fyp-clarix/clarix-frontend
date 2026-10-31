"use client";

import { ProfileMenu } from "@/features/auth/profile-menu";
import { useAuth } from "@/features/auth/use-auth";
import Link from "next/link";
import { Fragment, useCallback, useRef, useState, type CSSProperties } from "react";
import styles from "./landing.module.css";
import { MagneticLink } from "./ui/magnetic-link";
import { SplitFlap } from "./ui/split-flap";
import { useWorldLoop } from "./use-world-loop";
import { World } from "./world";

// Each word rises in after the one before it; i sets its delay.
const HEADLINE = [
  { words: [{ w: "Help", i: 0 }, { w: "finds", i: 1 }], accent: false },
  { words: [{ w: "its", i: 2 }, { w: "way.", i: 3 }], accent: true },
];

const reduceMotion = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The public landing page at "/": the hero stack and four pinned worlds. Design: docs/frontend-plan.md#landing-page-design */
export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { account, isLoading } = useAuth();
  const [eventTitle, setEventTitle] = useState("");
  const onAgentsEnter = useCallback(() => setEventTitle("BANJIR PANTAI TIMUR"), []);
  useWorldLoop(rootRef, onAgentsEnter);

  const signedOut = !account;

  return (
    <div ref={rootRef} className={styles.root}>
      <div className={styles.grain} aria-hidden="true" />
      <nav className={styles.nav} aria-label="Main">
        <div className={`${styles.wrap} ${styles.navInner}`}>
          <Link className={styles.mark} href="/" aria-label="Clarix home">
            CLARIX
          </Link>
          {isLoading ? (
            <span className={styles.navSlot} aria-hidden="true" />
          ) : account ? (
            <ProfileMenu />
          ) : (
            <Link className={styles.navlink} href="/login">
              Sign in
            </Link>
          )}
        </div>
      </nav>

      <main>
        <section className={styles.hero} data-hero>
          <div className={styles.heroGl} data-role="gl" aria-hidden="true" />
          <div className={styles.labels} data-role="labels" aria-hidden="true" />
          <div className={`${styles.wrap} ${styles.heroIn}`}>
            <div className={styles.heroCopy}>
              <h1 aria-label="Help finds its way.">
                {HEADLINE.map((line, li) => {
                  // The space sits between the clipped word wrappers, not inside them
                  const words = line.words.map(({ w, i }, wi) => (
                    <Fragment key={w}>
                      {wi > 0 && " "}
                      <span className={styles.w} aria-hidden="true">
                        <span style={{ "--i": i } as CSSProperties}>{w}</span>
                      </span>
                    </Fragment>
                  ));
                  return line.accent ? <em key={li}>{words}</em> : <span key={li}>{words}</span>;
                })}
              </h1>
              <p className={styles.sub}>Relief teams, volunteers and donors, connected to people in need.</p>
              {signedOut && (
                <>
                  <MagneticLink className={`${styles.btn} ${styles.brass} ${styles.ctaBig}`} href="/register">
                    Answer the call <span className={styles.arr} aria-hidden="true">→</span>
                  </MagneticLink>
                  <p className={styles.signin}>
                    Already answering? <Link href="/login">Sign in</Link>
                  </p>
                </>
              )}
            </div>
          </div>
          <div className={styles.heroFoot}>
            <div className={`${styles.wrap} ${styles.heroFootInner}`}>
              <span className={styles.cue} aria-hidden="true">
                Scroll
                <i />
              </span>
            </div>
          </div>
        </section>

        <World name="map" len={560}>
          <div className={styles.ov}>
            <div className={styles.wrap}>
              <h2>
                <span>Every need</span>
                <span data-at=".4">has a place.</span>
              </h2>
            </div>
          </div>
          <div className={styles.foot}>
            <div className={`${styles.wrap} ${styles.footInner}`}>
              <span data-role="scale">1 : 500</span>
              <span>Synthetic scenario · real public places</span>
            </div>
          </div>
        </World>

        <World name="agents" len={620}>
          <div className={styles.event} data-role="event" aria-hidden="true">
            <span className={styles.lbl}>Official event · simulated</span>
            <SplitFlap className={styles.evflap} text={eventTitle} length={19} instant={reduceMotion()} />
            <span className={styles.evsub}>Lead coordinator accepted</span>
            <span className={styles.req} data-role="req">
              PPS SK Manik Urai · 1,200 L water
            </span>
          </div>
          <div className={styles.ov}>
            <div className={styles.wrap}>
              <h2>
                <span data-at=".16" data-ink="">
                  Many agents.
                </span>
                <span data-at=".78">One decision.</span>
              </h2>
            </div>
          </div>
          <svg className={styles.cursor} data-role="cursor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 2l15 9-6.5 1.6L9 19z" />
          </svg>
          <div className={styles.foot}>
            <div className={`${styles.wrap} ${styles.footInner}`}>
              <span>Agent roles are illustrative</span>
            </div>
          </div>
        </World>

        <World name="chain" len={460} stageClassName={styles.deep}>
          <div className={styles.tip} data-role="tip" />
          <div className={styles.ov}>
            <div className={styles.wrap}>
              <h2>
                <span>Written</span>
                <span>in blocks.</span>
              </h2>
              <p>Each approval is recorded on the Sepolia testnet.</p>
            </div>
          </div>
          <div className={styles.foot}>
            <div className={`${styles.wrap} ${styles.footInner}`}>
              <span className={styles.status} data-role="status" aria-live="polite">
                Every link matches.
              </span>
              <span className={styles.ctl}>
                <button className={`${styles.btn} ${styles.small} ${styles.warn}`} data-role="tamper" type="button">
                  Edit a block
                </button>
                <button className={`${styles.btn} ${styles.small}`} data-role="restore" type="button" hidden>
                  Restore
                </button>
              </span>
            </div>
          </div>
        </World>

        <World name="glass" len={400}>
          <div className={styles.behind} aria-hidden="true">
            <canvas data-role="flow" />
          </div>
          <div className={styles.glass} data-role="glass" />
          <div className={styles.lens} data-role="lens" />
          <div className={styles.ov}>
            <div className={styles.wrap}>
              <h2>
                <span>See through</span>
                <span>every transfer.</span>
              </h2>
            </div>
          </div>
        </World>

        <section className={styles.cta}>
          <div className={styles.wrap}>
            <span className={styles.lbl}>{signedOut ? "Seat open" : "You're in"}</span>
            <SplitFlap className={styles.bigflap} text="YOUR TURN" length={9} whenVisible instant={reduceMotion()} />
            {signedOut && (
              <div className={styles.ctas}>
                <Link className={`${styles.btn} ${styles.brass}`} href="/register">
                  Answer the call →
                </Link>
                <Link className={styles.btn} href="/login">
                  Sign in
                </Link>
              </div>
            )}
          </div>
          <footer className={styles.footer}>
            <div className={`${styles.wrap} ${styles.footerInner}`}>
              <span>CLARIX · Final-year academic project</span>
              <span>Simulated events and data. TRNSK is a Sepolia test token with no monetary value.</span>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
