"use client";

import { Button, buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type { PublicRequest, PublicRequestItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { HandCoinsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { isOwnRequest, takesDonations } from "../lib/donate";
import { DonateDialog } from "./donate-dialog";

/**
 * Donate on a funds item that still needs something in an active event. Signed out: a sign-in link back here. Hidden
 * for the system admin and the requesting organization's members; the backend refuses them and the requester anyway.
 */
export function DonateButton({
  request,
  item,
  eventStatus,
}: {
  request: PublicRequest;
  item: PublicRequestItem;
  eventStatus: string;
}) {
  const { account, isLoading } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  if (isLoading || !takesDonations(item, eventStatus)) return null;
  if (!account) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(pathname)}`}
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "shrink-0 rounded-sm",
        )}
      >
        Sign in to donate
      </Link>
    );
  }
  if (isOwnRequest(account, request)) return null;

  return (
    <>
      <Button
        size="sm"
        className="shrink-0 rounded-sm"
        onClick={() => setOpen(true)}
      >
        <HandCoinsIcon aria-hidden="true" />
        Donate
      </Button>
      <DonateDialog
        open={open}
        request={request}
        item={item}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
