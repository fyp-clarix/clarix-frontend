import { EntityAvatar } from "@/components/display/entity-avatar";

type Owner = { id: string; name: string; logoUrl: string | null };

/** Whose stock an allocation uses, said plainly; your own organization's gets its own badge instead. */
export function OwnerLabel({
  owner,
  ownOrgId,
}: {
  owner: Owner;
  ownOrgId?: string;
}) {
  if (ownOrgId && owner.id === ownOrgId) {
    return (
      <span className="inline-flex items-center rounded-full bg-primary px-2 py-0.5 font-mono text-[10px] tracking-[0.08em] text-primary-foreground uppercase">
        Allocated to your org
      </span>
    );
  }
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border px-2 py-0.5">
      <span className="font-mono text-[10px] tracking-[0.08em] uppercase">
        Owner
      </span>
      <EntityAvatar
        url={owner.logoUrl}
        id={owner.id}
        name={owner.name}
        size={14}
        kind="organization"
      />
      <span className="truncate text-foreground">{owner.name}</span>
    </span>
  );
}
