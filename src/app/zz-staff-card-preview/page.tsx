"use client";
// TEMPORARY visual check of the merged profile block; delete after viewing.
import { StaffCard } from "@/features/auth/components/staff-card";
import type { Account } from "@/lib/api";

const account = {
  id: "00000000-0000-0000-0000-00000a1b2c3d",
  displayName: "Aina Rahman",
  email: "aina@example.test",
  avatarUrl: null,
  platformRole: "MEMBER",
  membership: { organizationId: "x", organizationName: "Pertubuhan Bantuan Contoh Kelantan", organizationLogoUrl: null, role: "LEAD_COORDINATOR" },
} as unknown as Account;

export default function Preview() {
  return (
    <main className="mx-auto grid w-full max-w-5xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      <section className="relative rounded-lg border border-border bg-card p-6 sm:p-7 lg:pr-[22rem]">
        <div className="flex flex-wrap items-center gap-6">
          <div className="size-32 rounded-full bg-muted" />
          <div className="grid gap-1.5">
            <span className="font-mono text-[11px] uppercase">Member</span>
            <h1 className="font-heading text-5xl leading-[0.92] font-extrabold uppercase">Aina Rahman</h1>
            <span className="text-muted-foreground">aina@example.test</span>
            <div className="mt-2 flex gap-2"><span className="h-10 w-32 rounded-sm border" /><span className="h-10 w-32 rounded-sm border" /><span className="h-10 w-32 rounded-sm border" /></div>
          </div>
        </div>
        <div className="mt-5 flex items-center gap-3 border-t border-border pt-5"><span className="size-9 rounded-sm bg-muted" /><span className="flex-1 text-sm font-semibold">Pertubuhan Bantuan Contoh Kelantan</span><span className="h-10 w-40 rounded-sm bg-primary" /></div>
        <StaffCard account={account} className="absolute -top-24 right-2 bottom-0 w-[21rem] max-lg:hidden" />
      </section>
      <section className="h-64 rounded-lg border border-border bg-card p-7"><h2 className="font-heading text-3xl uppercase">Wallet</h2></section>
    </main>
  );
}
