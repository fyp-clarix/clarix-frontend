"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PlatformRole } from "@/lib/api";
import { HandHeartIcon, LogOutIcon, RouteIcon, UserRoundIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "../hooks/use-auth";

const ROLE_LABEL: Record<PlatformRole, string> = { SYSTEM_ADMIN: "System administrator", MEMBER: "Member" };

/** Rounded account button: who is signed in, then Profile, My requests, My missions and Log out. Everything else is on /profile. */
export function ProfileMenu() {
  const { account, logOut } = useAuth();
  const router = useRouter();
  if (!account) return null;

  async function onLogOut() {
    try {
      await logOut();
      router.replace("/login");
      toast.success("Logged out");
    } catch {
      toast.error("Couldn't log out. Try again.");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="flex size-9 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <EntityAvatar url={account.avatarUrl} id={account.id} name={account.displayName} size={36} className="border border-border" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
            <span className="text-sm font-medium text-foreground">{account.displayName}</span>
            <span className="truncate text-xs text-muted-foreground">{account.email}</span>
            <span className="mt-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">{ROLE_LABEL[account.platformRole]}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/profile" />}>
          <UserRoundIcon />
          Profile
        </DropdownMenuItem>
        {/* The system admin doesn't submit requests */}
        {account.platformRole !== "SYSTEM_ADMIN" && (
          <>
            <DropdownMenuItem render={<Link href="/requests" />}>
              <HandHeartIcon />
              My requests
            </DropdownMenuItem>
            <DropdownMenuItem render={<Link href="/volunteer" />}>
              <RouteIcon />
              My missions
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onLogOut}>
          <LogOutIcon />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
