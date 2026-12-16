"use client";

import { TOKEN_SYMBOL } from "@/lib/token-amount";
import { SelectField, TextareaField } from "@/components/forms/form-controls";
import { BackLink } from "@/components/layout/back-link";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { SubmitButton, TextField } from "@/features/auth/components/form-parts";
import { RequestPlaceField } from "./request-place-field";
import type { UseFormReturn } from "react-hook-form";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { ApiError, errorMessage, loginPath } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, Trash2Icon } from "lucide-react";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useEffect } from "react";
import { useCopilotForm } from "@/hooks/use-copilot-form";
import { usePageContext } from "@/hooks/use-page-context";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { REQUEST_LIMITS } from "../../constants";
import {
  createRequestSchema,
  type CreateRequestOutput,
  type CreateRequestValues,
  type RequestItemValues,
} from "../../form-schemas";
import {
  canRequestAsMember,
  organizationToRequestFor,
} from "../../lib/permissions";
import {
  useCategories,
  useCreateAppeal,
  useCreateRequest,
  usePublicEvent,
} from "../../queries";

const EMPTY_ITEM: RequestItemValues = {
  categoryId: "",
  unit: "",
  targetQuantity: "",
  description: "",
};
/** The items Sirius drafted, read defensively: they come from outside this form. */
function draftedItems(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const { categoryCode, unit, targetQuantity, description } = item as Record<
      string,
      unknown
    >;
    if (typeof categoryCode !== "string") return [];
    return [
      {
        categoryCode,
        unit: typeof unit === "string" ? unit : "",
        targetQuantity:
          typeof targetQuantity === "string" ||
          typeof targetQuantity === "number"
            ? String(targetQuantity)
            : "",
        description:
          typeof description === "string" ? description.slice(0, 200) : "",
      },
    ];
  });
}

const legend =
  "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

/**
 * /events/[eventId]/requests/new: a request inside the event, as a member or for the caller's organization.
 * With `appeal`, /appeals/new: an appeal outside any event, funds only (2026-12-01).
 */
export function NewRequestView({ appeal = false }: { appeal?: boolean }) {
  const { eventId = "" } = useParams<{ eventId?: string }>();
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;
  const router = useRouter();
  const pathname = usePathname();
  // Opened from the workspace event page: go back there once published, not to the request.
  const fromWorkspace = useSearchParams().get("from") === "workspace";
  const event = usePublicEvent(eventId, !appeal);
  const categories = useCategories();
  const createInEvent = useCreateRequest(eventId);
  const createAppeal = useCreateAppeal();
  const create = appeal ? createAppeal : createInEvent;

  // The proxy only checks that a session cookie exists; an expired one lands here signed out
  useEffect(() => {
    if (!isLoading && !account) router.replace(loginPath(pathname));
  }, [account, isLoading, pathname, router]);

  const form = useForm<CreateRequestValues, unknown, CreateRequestOutput>({
    resolver: zodResolver(createRequestSchema),
    defaultValues: {
      title: "",
      description: "",
      place: { latitude: null, longitude: null, publicAddress: "", area: "" },
      requester: "MEMBER",
      items: [EMPTY_ITEM],
    },
  });
  const { control, setValue } = form;
  const items = useFieldArray({ control, name: "items" });
  const requester = useWatch({ control, name: "requester" });
  const chosen = useWatch({ control, name: "items" });
  const title = useWatch({ control, name: "title" });
  const description = useWatch({ control, name: "description" });

  // An appeal has no participants to check: any requester role of the caller's organization may start one.
  const organization = organizationToRequestFor(
    account,
    appeal
      ? [account?.membership?.organizationId ?? ""]
      : (event.data?.organizations.map((org) => org.id) ?? []),
  );
  // Members and organizations alike may ask for funds: they are paid to the requester's own wallet (S6). An appeal asks for funds only.
  const allowed = (categories.data ?? []).filter(
    (c) => !appeal || c.supportedType === "FUNDS",
  );

  // Sirius can see this form is open and offer to draft the items from the title and description. It reads those two
  // fields only when the user accepts, and never the place.
  usePageContext(
    appeal
      ? { view: "New appeal form" }
      : event.data
        ? {
            view: "New request form",
            entities: [
              {
                kind: "event",
                id: event.data.event.id,
                label: event.data.event.title,
              },
            ],
          }
        : null,
  );
  useCopilotForm({
    name: appeal ? "new-appeal" : "new-request",
    fields: ["title", "description", "items"],
    filled: [
      title.trim().length >= 8 && "title",
      description.trim().length >= 12 && "description",
      chosen.some((item) => item.categoryId) && "items",
    ].filter((name): name is string => !!name),
    handle: {
      values: () => ({
        title: form.getValues("title"),
        description: form.getValues("description"),
      }),
      apply: (values) => {
        const drafted = draftedItems(values.items).flatMap((item) => {
          const category = allowed.find((c) => c.code === item.categoryCode);
          if (!category) return [];
          return [
            {
              categoryId: category.id,
              unit: category.allowedUnits.includes(item.unit) ? item.unit : "",
              targetQuantity: item.targetQuantity,
              description: item.description,
            },
          ];
        });
        if (drafted.length > 0) items.replace(drafted);
      },
    },
  });

  async function submit({ requester: who, ...values }: CreateRequestOutput) {
    try {
      const created = await create.mutateAsync({
        ...values,
        asOrganization: who === "ORGANIZATION",
      });
      toast.success(appeal ? "Appeal published" : "Request published");
      if (appeal) router.push(`/appeals/${created.id}`);
      else if (fromWorkspace && account?.membership)
        router.push(
          `/organizations/${account.membership.organizationId}/workspace/events/${eventId}`,
        );
      else router.push(`/requests/${created.id}`);
    } catch (error) {
      // 400 (an item's category or unit, a place outside Malaysia), 403 (role or participation) and 409 (event no longer active)
      if (error instanceof ApiError && [400, 403, 409].includes(error.status)) {
        form.setError("root", {
          message: error.messages[0] ?? "This request can't be published.",
        });
      } else {
        toast.error(
          errorMessage(error, "Couldn't publish the request. Try again."),
        );
      }
    }
  }

  const back = appeal ? (
    <BackLink
      fallback="/appeals"
      label="Appeals"
      className="-ml-0.5 justify-self-start"
    />
  ) : (
    <BackLink
      fallback={`/events/${eventId}`}
      label="Event"
      className="-ml-0.5 justify-self-start"
    />
  );

  if (isLoading || !account || (!appeal && event.isLoading)) {
    return (
      <main
        className="mx-auto grid w-full max-w-2xl flex-1 content-start gap-4 px-5 pt-26 pb-16"
        aria-busy="true"
      >
        <Skeleton className="h-12 w-80" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-40 w-full" />
      </main>
    );
  }

  const refusal = !canRequestAsMember(account)
    ? "The system administrator doesn't submit requests."
    : appeal
      ? null
      : !event.data
        ? "This event doesn't exist, or it is still waiting for its lead."
        : event.data.event.status !== "ACTIVE"
          ? "This event is no longer active, so it doesn't take new requests."
          : null;
  if (refusal) {
    return (
      <main className="mx-auto grid w-full max-w-md flex-1 content-start gap-3 px-5 pt-26 pb-16">
        {back}
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">
          Can&apos;t request here
        </h1>
        <p className="text-sm text-muted-foreground">{refusal}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto grid w-full max-w-2xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      {back}
      <div>
        <h1 className="font-heading text-5xl leading-[0.9] font-extrabold text-foreground uppercase">
          {appeal ? "Start an appeal" : "Request help"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {appeal ? (
            <>
              Raise funds outside any event. Donations go straight to your
              wallet, or your organization&apos;s.{" "}
            </>
          ) : (
            <>
              In{" "}
              <span className="font-medium text-foreground">
                {event.data!.event.title}
              </span>
              .{" "}
            </>
          )}
          It is public as soon as it&apos;s published, so pin a public spot near
          the need, never a home, and give no personal details.
        </p>
      </div>

      <form
        noValidate
        onSubmit={form.handleSubmit(submit)}
        className="grid gap-6"
      >
        <FieldGroup>
          {organization && (
            <SelectField
              control={control}
              name="requester"
              label="Request as"
              placeholder="Choose who is asking"
              options={[
                { value: "MEMBER", label: "Myself" },
                { value: "ORGANIZATION", label: organization.name },
              ]}
              hint={
                requester === "ORGANIZATION"
                  ? "Your organization's own shortfall. Funds go to the organization's wallet."
                  : undefined
              }
            />
          )}
          <TextField
            control={control}
            name="title"
            label="Title"
            autoComplete="off"
            hint="For example, Food packs for evacuees at the relief point."
          />
          <TextareaField
            control={control}
            name="description"
            label="What is needed and why"
          />
        </FieldGroup>
        <FieldGroup>
          <RequestPlaceField
            form={
              form as unknown as UseFormReturn<
                { place: CreateRequestValues["place"] },
                unknown,
                unknown
              >
            }
          />
        </FieldGroup>

        <fieldset className="grid gap-3">
          <legend className={`${legend} mb-1`}>Items</legend>
          {items.fields.map((field, index) => {
            const category = categories.data?.find(
              (c) => c.id === chosen[index]?.categoryId,
            );
            return (
              <div
                key={field.id}
                className="grid gap-4 rounded-sm border border-border bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={legend}>Item {index + 1}</span>
                  {items.fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="rounded-sm text-muted-foreground"
                      onClick={() => items.remove(index)}
                      aria-label={`Remove item ${index + 1}`}
                    >
                      <Trash2Icon aria-hidden="true" />
                      Remove
                    </Button>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField
                    control={control}
                    name={`items.${index}.categoryId`}
                    label="Category"
                    placeholder={
                      categories.isLoading ? "Loading…" : "Choose a category"
                    }
                    options={allowed.map((c) => ({
                      value: c.id,
                      label: c.name,
                    }))}
                    onChosen={() => setValue(`items.${index}.unit`, "")}
                  />
                  <SelectField
                    control={control}
                    name={`items.${index}.unit`}
                    label="Unit"
                    placeholder={
                      category ? "Choose a unit" : "Choose a category first"
                    }
                    options={(category?.allowedUnits ?? []).map((u) => ({
                      value: u,
                      label: u,
                    }))}
                    disabled={!category}
                  />
                </div>
                <TextField
                  control={control}
                  name={`items.${index}.targetQuantity`}
                  label="Target"
                  inputMode="decimal"
                  autoComplete="off"
                  hint={
                    category?.supportedType === "FUNDS"
                      ? requester === "ORGANIZATION"
                        ? `In ${TOKEN_SYMBOL}, paid to your organization's wallet.`
                        : `In ${TOKEN_SYMBOL}, paid to your wallet.`
                      : "Up to 3 decimal places."
                  }
                />
                <TextField
                  control={control}
                  name={`items.${index}.description`}
                  label="What exactly"
                  autoComplete="off"
                  hint="For example, Family food packs for 25 households."
                />
              </div>
            );
          })}
          {items.fields.length < REQUEST_LIMITS.items && (
            <Button
              type="button"
              variant="outline"
              className="h-10 justify-self-start rounded-sm px-4"
              onClick={() => items.append(EMPTY_ITEM)}
            >
              <PlusIcon aria-hidden="true" />
              Add item
            </Button>
          )}
        </fieldset>

        {form.formState.errors.root?.message && (
          <p role="alert" className="text-sm text-destructive">
            {form.formState.errors.root.message}
          </p>
        )}
        <SubmitButton pending={form.formState.isSubmitting}>
          {appeal ? "Publish appeal" : "Publish request"}
        </SubmitButton>
      </form>
    </main>
  );
}
