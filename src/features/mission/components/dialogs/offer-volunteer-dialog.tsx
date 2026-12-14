"use client";

import { EntityAvatar } from "@/components/display/entity-avatar";
import { FormDialog } from "@/components/forms/form-dialog";
import { Field, FieldError } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ApiError,
  applyFieldErrors,
  errorMessage,
  type Mission,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { offerSchema, type OfferValues } from "../../form-schemas";
import {
  useOfferVolunteer,
  useVolunteerCandidates,
} from "../../queries/missions";
import { volunteerCount } from "../../lib/volunteers";

type OfferVolunteerDialogProps = {
  mission: Mission;
  open: boolean;
  onClose: () => void;
};

/** A coordinator of the contributing organization offers the mission to one of its active volunteers. */
export function OfferVolunteerDialog({
  mission,
  open,
  onClose,
}: OfferVolunteerDialogProps) {
  const orgId = mission.contributor.id;
  const offer = useOfferVolunteer(orgId, mission.id);
  const candidates = useVolunteerCandidates(orgId, open);
  const form = useForm<OfferValues>({
    resolver: zodResolver(offerSchema),
    defaultValues: { membershipId: "" },
  });
  const { reset, setError, control } = form;

  useEffect(() => {
    if (open) reset({ membershipId: "" });
  }, [open, reset]);

  // Already offered or taking part can't be offered again; declined or released ones can.
  const taken = new Map(
    mission.volunteers
      .filter((v) => v.status === "OFFERED" || v.status === "ACCEPTED")
      .map((v) => [v.membershipId, v.status]),
  );

  async function submit(values: OfferValues) {
    try {
      await offer.mutateAsync(values);
      toast.success("Offer sent.");
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409)
        setError("root", { message: errorMessage(error, "Couldn't offer.") });
      else if (applyFieldErrors(error, setError, ["membershipId"]).length)
        toast.error(errorMessage(error, "Couldn't offer. Try again."));
    }
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Offer to volunteer"
      description={`${volunteerCount(mission)}. The member accepts or declines in My missions.`}
      submitLabel="Send offer"
      pending={form.formState.isSubmitting}
      rootError={form.formState.errors.root?.message}
      onSubmit={form.handleSubmit(submit)}
    >
      <Controller
        control={control}
        name="membershipId"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            {candidates.isLoading ? (
              <div className="grid gap-1.5" aria-busy="true">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : candidates.isError ? (
              <p className="text-sm text-muted-foreground">
                Couldn&apos;t load your members. Close and try again.
              </p>
            ) : !candidates.data?.length ? (
              <p className="rounded-sm border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No active member volunteers yet. An org admin turns volunteering
                on under Members.
              </p>
            ) : (
              <div
                role="radiogroup"
                aria-label="Member"
                className="grid max-h-72 gap-1.5 overflow-y-auto"
              >
                {candidates.data.map((member) => {
                  const status = taken.get(member.id);
                  const on = field.value === member.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={status !== undefined}
                      onClick={() => field.onChange(member.id)}
                      className={cn(
                        "grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 rounded-sm border bg-background px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-55",
                        on
                          ? "border-primary ring-1 ring-primary"
                          : "border-border enabled:hover:border-foreground/40",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-4 place-items-center rounded-full border-[1.5px]",
                          on ? "border-primary" : "border-muted-foreground",
                        )}
                        aria-hidden="true"
                      >
                        {on && (
                          <span className="size-2 rounded-full bg-primary" />
                        )}
                      </span>
                      <EntityAvatar
                        url={member.avatarUrl}
                        id={member.accountId}
                        name={member.displayName}
                        size={28}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {member.displayName}
                        </span>
                        {status && (
                          <span className="block text-xs text-muted-foreground">
                            {status === "ACCEPTED"
                              ? "Already on this mission"
                              : "Already offered"}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
    </FormDialog>
  );
}
