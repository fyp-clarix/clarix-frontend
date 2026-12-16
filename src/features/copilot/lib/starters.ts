import type { PageEntity } from "@/lib/api";

const BY_KIND: Partial<Record<PageEntity["kind"], string[]>> = {
  mission: [
    "What is this mission waiting on?",
    "Who should carry this mission?",
    "What else is going to this request?",
  ],
  request: [
    "Who can cover this request?",
    "What is still short here?",
    "Is anything like this already open?",
  ],
  appeal: ["How is this appeal doing?", "Who has given to this appeal?"],
  event: [
    "What is most urgent here?",
    "What are we short of?",
    "What is waiting on me?",
  ],
};
const ANYWHERE = [
  "What needs me today?",
  "Which requests are still uncovered?",
  "What is running low in our stock?",
];

/** Three questions to start from, about the most specific thing on screen (the last entity a page added). */
export function starters(entities: PageEntity[] = []): string[] {
  for (const entity of entities.toReversed()) {
    const found = BY_KIND[entity.kind];
    if (found) return found.slice(0, 3);
  }
  return ANYWHERE;
}
