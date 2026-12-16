"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useFeaturedEvents } from "@/features/request/queries";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { AppealsStrip } from "@/features/request/components/appeal/appeals-strip";
import { sectionTitle } from "../lib/event-colors";
import { ActivityStrip } from "./activity-strip";
import { BrowseEvents } from "./browse-events";
import { HelpMap } from "./help-map";
import { HeroSlider } from "./hero-slider";

const noop = () => () => {};
// The visitor's own hour, read only in the browser; the server says a neutral hello.
const useGreeting = () =>
  useSyncExternalStore(
    noop,
    () => {
      const hour = new Date().getHours();
      return hour < 12
        ? "Good morning"
        : hour < 18
          ? "Good afternoon"
          : "Good evening";
    },
    () => "Welcome back",
  );

/**
 * /home: where members and organization staff land after signing in. Featured events, their own activity, then
 * events to browse with the map of where help is needed beside them (the map follows as the list scrolls).
 */
export function HomeView() {
  const { account, isLoading } = useAuth();
  const hydrated = useHydrated();
  const greeting = useGreeting();
  const featured = useFeaturedEvents();
  const membership = account?.membership;

  return (
    <main className="mx-auto grid w-full max-w-7xl flex-1 content-start gap-12 px-5 pt-22 pb-20">
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!hydrated || isLoading || !account ? (
            <Skeleton className="h-9 w-72 max-w-full" />
          ) : (
            <div>
              <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
                {greeting}, {account.displayName}
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Relief needs across Malaysia, updated live.
              </p>
            </div>
          )}
          {membership && (
            <Link
              href={`/organizations/${membership.organizationId}/workspace`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-10 rounded-sm px-3.5",
              )}
            >
              <EntityAvatar
                url={membership.organizationLogoUrl}
                id={membership.organizationId}
                name={membership.organizationName}
                size={22}
                kind="organization"
              />
              {membership.organizationName} workspace
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          )}
        </div>
        <HeroSlider
          data={featured.data}
          isLoading={featured.isLoading}
          isError={featured.isError}
          onRetry={() => featured.refetch()}
        />
      </div>

      {account && <ActivityStrip account={account} />}
      <div className="grid gap-x-8 gap-y-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_27rem]">
        <BrowseEvents />
        <div className="lg:sticky lg:top-20">
          <HelpMap />
        </div>
      </div>
      <AppealsStrip titleClassName={sectionTitle} />
    </main>
  );
}
