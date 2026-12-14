"use client";

import type { Account } from "@/lib/api";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// three.js stays out of every other page's bundle.
const Lanyard = dynamic(() => import("@/components/display/lanyard/lanyard"), {
  ssr: false,
});

const ROLE: Record<string, string> = {
  ORG_ADMIN: "Org admin",
  LEAD_COORDINATOR: "Lead coordinator",
  COORDINATOR: "Coordinator",
  STAFF: "Staff",
};
const W = 1024;
const H = 1440; // the Lanyard face for a portrait card
const INK = "#1a2026";
const PAPER = "#fbfaf6";
const BRONZE = "#7e5f2a";
const BRASS = "#e6c88d";
const MUTE = "#566169";

// next/font gives the families hashed names; read them from the variables the layout sets.
function fontFamily(variable: string, fallback: string) {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(variable)
    .trim();
  return value || fallback;
}

function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous"; // a picture without CORS headers would taint the canvas: fall back to initials
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  start: number,
  maxWidth: number,
) {
  let size = start;
  ctx.font = font(size);
  while (ctx.measureText(text).width > maxWidth && size > 24)
    ctx.font = font((size -= 4));
  return size;
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
) {
  const scale = Math.max(size / image.width, size / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h);
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

/** Paints the badge's front and back as PNG data URLs: the Lanyard maps them onto the card. */
async function paintCard(
  account: Account,
): Promise<{ front: string; back: string } | null> {
  const membership = account.membership;
  if (!membership) return null;
  await document.fonts.ready;
  const heading = fontFamily("--font-big-shoulders", "Impact, sans-serif");
  const stencil = fontFamily("--font-bs-stencil", heading);
  const sans = fontFamily("--font-plex-sans", "Helvetica, sans-serif");
  const mono = fontFamily("--font-plex-mono", "Menlo, monospace");
  const [avatar, logo] = await Promise.all([
    loadImage(account.avatarUrl),
    loadImage(membership.organizationLogoUrl),
  ]);

  // ── Front ──
  const front = document.createElement("canvas");
  front.width = W;
  front.height = H;
  const f = front.getContext("2d")!;
  f.fillStyle = PAPER;
  f.fillRect(0, 0, W, H);
  // Header band, kept below the strap slot near the top edge.
  f.fillStyle = INK;
  f.fillRect(0, 0, W, 360);
  f.fillStyle = BRONZE;
  f.fillRect(0, 352, W, 12);
  f.fillStyle = PAPER;
  f.textAlign = "center";
  f.font = `800 120px ${stencil}`;
  f.fillText("CLARIX", W / 2, 270);
  f.fillStyle = BRASS;
  f.font = `600 30px ${mono}`;
  f.fillText("RELIEF STAFF", W / 2, 320);

  // Photo.
  const photo = 380;
  const px = (W - photo) / 2;
  const py = 430;
  f.save();
  f.beginPath();
  f.roundRect(px, py, photo, photo, 36);
  f.clip();
  f.fillStyle = "#4f667b";
  f.fillRect(px, py, photo, photo);
  try {
    if (avatar) drawImageCover(f, avatar, px, py, photo);
    else throw new Error("no picture");
  } catch {
    f.fillStyle = PAPER;
    f.font = `800 170px ${heading}`;
    f.textBaseline = "middle";
    f.fillText(initials(account.displayName), W / 2, py + photo / 2 + 8);
    f.textBaseline = "alphabetic";
  }
  f.restore();
  f.strokeStyle = INK;
  f.lineWidth = 6;
  f.beginPath();
  f.roundRect(px, py, photo, photo, 36);
  f.stroke();

  // Name and role.
  f.fillStyle = INK;
  const name = account.displayName.toUpperCase();
  fitText(f, name, (s) => `800 ${s}px ${heading}`, 112, W - 140);
  f.fillText(name, W / 2, 940);
  f.fillStyle = BRONZE;
  f.font = `600 40px ${mono}`;
  f.fillText(
    ROLE[membership.role]?.toUpperCase() ?? membership.role,
    W / 2,
    1005,
  );

  // Organization row.
  f.fillStyle = "#e9e5dc";
  f.fillRect(70, 1070, W - 140, 150);
  const logoSize = 110;
  f.save();
  f.beginPath();
  f.roundRect(90, 1090, logoSize, logoSize, 16);
  f.clip();
  f.fillStyle = "#4a6a5c";
  f.fillRect(90, 1090, logoSize, logoSize);
  try {
    if (logo) drawImageCover(f, logo, 90, 1090, logoSize);
  } catch {
    // A picture without CORS headers: keep the plain tile.
  }
  f.restore();
  f.textAlign = "left";
  f.fillStyle = INK;
  fitText(
    f,
    membership.organizationName,
    (s) => `600 ${s}px ${sans}`,
    46,
    W - 140 - logoSize - 70,
  );
  f.fillText(membership.organizationName, 230, 1158);
  f.fillStyle = MUTE;
  f.font = `400 28px ${mono}`;
  f.fillText("VERIFIED ORGANIZATION", 230, 1198);

  // Footer strip.
  f.fillStyle = INK;
  f.fillRect(0, H - 130, W, 130);
  f.fillStyle = BRASS;
  f.font = `600 30px ${mono}`;
  f.fillText(`ID ${account.id.slice(-8).toUpperCase()}`, 70, H - 52);
  f.textAlign = "right";
  f.fillStyle = PAPER;
  f.fillText("clarix · Malaysia", W - 70, H - 52);

  // ── Back ──
  const back = document.createElement("canvas");
  back.width = W;
  back.height = H;
  const b = back.getContext("2d")!;
  b.fillStyle = INK;
  b.fillRect(0, 0, W, H);
  b.strokeStyle = "rgba(230,200,141,0.12)";
  b.lineWidth = 2;
  for (let y = 420; y < H - 200; y += 36) {
    b.beginPath();
    b.moveTo(0, y);
    b.bezierCurveTo(W * 0.3, y - 40, W * 0.7, y + 40, W, y);
    b.stroke();
  }
  b.textAlign = "center";
  b.fillStyle = PAPER;
  b.font = `800 150px ${stencil}`;
  b.fillText("CLARIX", W / 2, 760);
  b.fillStyle = BRASS;
  b.font = `600 32px ${mono}`;
  b.fillText("DISASTER-RELIEF COORDINATION", W / 2, 830);
  b.fillStyle = "#c9cfd4";
  b.font = `400 36px ${sans}`;
  b.fillText("If found, please return to", W / 2, H - 300);
  b.fillStyle = PAPER;
  fitText(
    b,
    membership.organizationName,
    (s) => `600 ${s}px ${sans}`,
    44,
    W - 140,
  );
  b.fillText(membership.organizationName, W / 2, H - 240);

  return {
    front: front.toDataURL("image/png"),
    back: back.toDataURL("image/png"),
  };
}

/** The member's staff badge, hanging from a lanyard they can drag. Painted in the browser from their account. */
export function StaffCard({
  account,
  className,
}: {
  account: Account;
  className?: string;
}) {
  const [faces, setFaces] = useState<{ front: string; back: string } | null>(
    null,
  );
  const key = `${account.id}|${account.displayName}|${account.avatarUrl}|${account.membership?.organizationName}|${account.membership?.organizationLogoUrl}|${account.membership?.role}`;

  useEffect(() => {
    let cancelled = false;
    paintCard(account)
      .then((painted) => !cancelled && setFaces(painted))
      .catch(() => !cancelled && setFaces(null));
    return () => {
      cancelled = true;
    };
    // Repaint only when what the card shows changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!faces) return <div className={className} aria-hidden="true" />;
  return (
    <div
      className={className}
      role="img"
      aria-label={`Staff card: ${account.displayName}, ${ROLE[account.membership?.role ?? ""] ?? ""} at ${account.membership?.organizationName ?? ""}. Drag to swing it.`}
    >
      <Lanyard
        frontImage={faces.front}
        backImage={faces.back}
        strapColor={INK}
        cardColor={PAPER}
        finish="glossy"
        metal="silver"
        size={0.62}
        strapLength={0.42}
        cornerRadius={0.25}
      />
    </div>
  );
}
