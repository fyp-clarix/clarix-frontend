import { redirect } from "next/navigation";

// Suggestions became the "Needs you" view of the Agent page (2026-12-16). Old links, with their ?event= and
// ?focus=, still work.
export default async function WorkspaceSuggestionsPage({
  params,
  searchParams,
}: PageProps<"/organizations/[orgId]/workspace/suggestions">) {
  const { orgId } = await params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams))
    for (const one of [value].flat())
      if (one !== undefined) query.append(key, one);
  const search = query.toString();
  redirect(
    `/organizations/${orgId}/workspace/agent${search ? `?${search}` : ""}`,
  );
}
