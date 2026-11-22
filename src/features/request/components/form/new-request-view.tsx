"use client";

import { SelectField, TextareaField } from "@/components/forms/form-controls";
import { BackLink } from "@/components/layout/back-link";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { SubmitButton, TextField } from "@/features/auth/components/form-parts";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { ApiError, errorMessage } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { REQUEST_LIMITS } from "../../constants";
import { createRequestSchema, type CreateRequestOutput, type CreateRequestValues, type RequestItemValues } from "../../form-schemas";
import { canRequestAsMember, organizationToRequestFor } from "../../lib/permissions";
import { useCategories, useCreateRequest, useLocations, usePublicEvent } from "../../queries";

const EMPTY_ITEM: RequestItemValues = { categoryId: "", unit: "", targetQuantity: "", description: "" };
const legend = "font-mono text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase";

/** /events/[eventId]/requests/new: a request inside the event, as a member or for the caller's organization. */
export function NewRequestView() {
  const { eventId } = useParams<{ eventId: string }>();
  const { account, isLoading: sessionLoading } = useAuth();
  const isLoading = useHydrated() ? sessionLoading : true;
  const router = useRouter();
  const pathname = usePathname();
  const event = usePublicEvent(eventId);
  const categories = useCategories();
  const locations = useLocations();
  const create = useCreateRequest(eventId);

  // The proxy only checks that a session cookie exists; an expired one lands here signed out
  useEffect(() => {
    if (!isLoading && !account) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [account, isLoading, pathname, router]);

  const form = useForm<CreateRequestValues, unknown, CreateRequestOutput>({
    resolver: zodResolver(createRequestSchema),
    defaultValues: { title: "", description: "", locationId: "", requester: "MEMBER", items: [EMPTY_ITEM] },
  });
  const { control, setValue } = form;
  const items = useFieldArray({ control, name: "items" });
  const requester = useWatch({ control, name: "requester" });
  const chosen = useWatch({ control, name: "items" });

  const organization = organizationToRequestFor(account, event.data?.organizations.map((org) => org.id) ?? []);
  // Organizations have no wallet until S6, so they can't ask for funds yet.
  const allowed = (categories.data ?? []).filter((c) => requester === "MEMBER" || c.supportedType !== "FUNDS");

  async function submit({ requester: who, ...values }: CreateRequestOutput) {
    try {
      const created = await create.mutateAsync({ ...values, asOrganization: who === "ORGANIZATION" });
      toast.success("Request published");
      router.push(`/requests/${created.id}`);
    } catch (error) {
      // 400 (an item's category or unit, an unknown place), 403 (role or participation) and 409 (event no longer active)
      if (error instanceof ApiError && [400, 403, 409].includes(error.status)) {
        form.setError("root", { message: error.messages[0] ?? "This request can't be published." });
      } else {
        toast.error(errorMessage(error, "Couldn't publish the request. Try again."));
      }
    }
  }

  const back = <BackLink fallback={`/events/${eventId}`} label="Event" className="-ml-0.5 justify-self-start" />;

  if (isLoading || !account || event.isLoading) {
    return (
      <main className="mx-auto grid w-full max-w-2xl flex-1 content-start gap-4 px-5 pt-26 pb-16" aria-busy="true">
        <Skeleton className="h-12 w-80" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-40 w-full" />
      </main>
    );
  }

  const refusal = !event.data
    ? "This event doesn't exist, or it is still waiting for its lead."
    : event.data.event.status !== "ACTIVE"
      ? "This event is no longer active, so it doesn't take new requests."
      : !canRequestAsMember(account)
        ? "The system administrator doesn't submit requests."
        : null;
  if (refusal) {
    return (
      <main className="mx-auto grid w-full max-w-md flex-1 content-start gap-3 px-5 pt-26 pb-16">
        {back}
        <h1 className="font-heading text-4xl leading-none font-extrabold text-foreground uppercase">Can&apos;t request here</h1>
        <p className="text-sm text-muted-foreground">{refusal}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto grid w-full max-w-2xl flex-1 content-start gap-6 px-5 pt-26 pb-16">
      {back}
      <div>
        <h1 className="font-heading text-5xl leading-[0.9] font-extrabold text-foreground uppercase">Request help</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          In <span className="font-medium text-foreground">{event.data!.event.title}</span>. Requests are public as soon as they&apos;re published; use synthetic details
          only and a public place, never a home address.
        </p>
      </div>

      <form noValidate onSubmit={form.handleSubmit(submit)} className="grid gap-6">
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
              onChosen={(value) => {
                // A funds item already chosen would be refused for an organization
                if (value !== "ORGANIZATION") return;
                chosen.forEach((item, index) => {
                  if (categories.data?.find((c) => c.id === item.categoryId)?.supportedType === "FUNDS") {
                    setValue(`items.${index}.categoryId`, "");
                    setValue(`items.${index}.unit`, "");
                  }
                });
              }}
              hint={requester === "ORGANIZATION" ? "Your organization's own shortfall. Organizations can ask for funds once their wallet is set up." : undefined}
            />
          )}
          <TextField control={control} name="title" label="Title" autoComplete="off" hint="For example, Food packs for evacuees at the relief point." />
          <TextareaField control={control} name="description" label="What is needed and why" />
          <SelectField
            control={control}
            name="locationId"
            label="Place"
            placeholder={locations.isLoading ? "Loading places…" : "Choose a public place"}
            options={(locations.data ?? []).map((l) => ({ value: l.id, label: `${l.name} · ${l.publicAddress}` }))}
            disabled={!locations.data}
            hint="Public places only."
          />
        </FieldGroup>

        <fieldset className="grid gap-3">
          <legend className={`${legend} mb-1`}>Items</legend>
          {items.fields.map((field, index) => {
            const category = categories.data?.find((c) => c.id === chosen[index]?.categoryId);
            return (
              <div key={field.id} className="grid gap-4 rounded-sm border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className={legend}>Item {index + 1}</span>
                  {items.fields.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" className="rounded-sm text-muted-foreground" onClick={() => items.remove(index)} aria-label={`Remove item ${index + 1}`}>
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
                    placeholder={categories.isLoading ? "Loading…" : "Choose a category"}
                    options={allowed.map((c) => ({ value: c.id, label: c.name }))}
                    onChosen={() => setValue(`items.${index}.unit`, "")}
                  />
                  <SelectField
                    control={control}
                    name={`items.${index}.unit`}
                    label="Unit"
                    placeholder={category ? "Choose a unit" : "Choose a category first"}
                    options={(category?.allowedUnits ?? []).map((u) => ({ value: u, label: u }))}
                    disabled={!category}
                  />
                </div>
                <TextField control={control} name={`items.${index}.targetQuantity`} label="Target" inputMode="decimal" autoComplete="off" hint={category?.supportedType === "FUNDS" ? "In TRNSK, paid to your wallet." : "Up to 3 decimal places."} />
                <TextField control={control} name={`items.${index}.description`} label="What exactly" autoComplete="off" hint="For example, Family food packs for 25 households." />
              </div>
            );
          })}
          {items.fields.length < REQUEST_LIMITS.items && (
            <Button type="button" variant="outline" className="h-10 justify-self-start rounded-sm px-4" onClick={() => items.append(EMPTY_ITEM)}>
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
        <SubmitButton pending={form.formState.isSubmitting}>Publish request</SubmitButton>
      </form>
    </main>
  );
}
