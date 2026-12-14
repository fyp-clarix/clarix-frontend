// The Merkle check drawn in at most three layers: the record, what it is joined into, and the root. Sides and group sizes
// follow the tree as it was really built (clarix-backend audit/anchor/merkle.ts: leaves in order, an odd one carried up).
// A longer proof keeps its first and last joins; the ones between are counted, not drawn.

export type Frame = {
  w: number;
  h: number;
  /** Put the blockchain's copy above the root (phones) instead of beside it. */ stacked: boolean;
};
export type TreeNode = {
  id: string;
  x: number;
  y: number;
  r: number;
  /** path: the record, or a node built from it. neighbour: what it is joined with. other: the records behind a neighbour. */
  role: "path" | "neighbour" | "other";
  /** path: its place from the record (0) to the root. neighbour: the join that uses it. */
  step: number;
  parent: string | null;
  /** When it appears, 0 to 1, from the bottom layer up and left to right. */
  order: number;
};
export type MerkleLayout = {
  nodes: TreeNode[];
  chain: { x: number; y: number; r: number };
};

type Join = { left: boolean; size: number };
type Branch = {
  id: string;
  role: TreeNode["role"];
  step: number;
  children: Branch[];
};

/** The joins to draw: every one of a short proof, or the first and last of a longer one. */
export const drawn = <T>(joins: T[]) =>
  joins.length <= 2 ? joins : [joins[0], joins[joins.length - 1]];

/** Each join on the way up: whether the neighbour is on the left, and how many records it stands for. */
function joinsOf(leafCount: number, leafIndex: number, steps: number): Join[] {
  const joins: Join[] = [];
  for (
    let n = leafCount, i = leafIndex, span = 1;
    n > 1;
    n = Math.ceil(n / 2), i >>= 1, span *= 2
  ) {
    const other = i ^ 1;
    if (other < n)
      joins.push({
        left: other < i,
        size: Math.min(span, leafCount - other * span),
      });
  }
  // A proof that doesn't fit the tree it names is drawn as the plain tree its length implies.
  return joins.length === steps
    ? joins
    : Array.from({ length: steps }, (_, i) => ({ left: false, size: 2 ** i }));
}

export function merkleLayout(
  {
    leafCount,
    leafIndex,
    steps,
  }: { leafCount: number; leafIndex: number; steps: number },
  frame: Frame,
): MerkleLayout {
  const joins = drawn(joinsOf(leafCount, leafIndex, steps));
  const root = joins.reduce<Branch>(
    (below, { left, size }, step) => {
      // The records behind a neighbour are only shown under the top pair, so the tree stays three layers tall.
      const behind =
        size > 1 && step === joins.length - 1
          ? ["a", "b"].map((k): Branch => ({
              id: `o${k}`,
              role: "other",
              step,
              children: [],
            }))
          : [];
      const neighbour: Branch = {
        id: `n${step}`,
        role: "neighbour",
        step,
        children: behind,
      };
      return {
        id: `p${step + 1}`,
        role: "path",
        step: step + 1,
        children: left ? [neighbour, below] : [below, neighbour],
      };
    },
    { id: "p0", role: "path", step: 0, children: [] },
  );
  const depthOf = (b: Branch): number =>
    b.children.length ? 1 + Math.max(...b.children.map(depthOf)) : 0;
  const leavesOf = (b: Branch): number =>
    b.children.length ? b.children.reduce((sum, c) => sum + leavesOf(c), 0) : 1;

  const layers = depthOf(root);
  const slots = leavesOf(root);
  const slot = frame.stacked ? Math.min(96, (frame.w - 40) / slots) : 130;
  const r = frame.stacked ? 20 : 24;
  const head = frame.stacked ? 130 : 24;
  const gap = frame.stacked ? 108 : 124;
  const top = head + (frame.h - head - gap * layers) / 2;

  const nodes: TreeNode[] = [];
  let next = 0;
  const place = (b: Branch, parent: string | null, layer: number): number => {
    const node: TreeNode = {
      id: b.id,
      x: 0,
      y: top + layer * gap,
      r: b.role === "other" ? r * 0.5 : r,
      role: b.role,
      step: b.step,
      parent,
      order: 0,
    };
    nodes.push(node);
    const xs = b.children.map((c) => place(c, b.id, layer + 1));
    node.x = xs.length ? (xs[0] + xs[1]) / 2 : (next++ + 0.5) * slot;
    return node.x;
  };
  const chainX = place(root, null, 0) + (frame.stacked ? 0 : 250);

  // The tree and the blockchain's copy are centred together.
  const shift = frame.w / 2 - Math.max(slots * slot, chainX + r) / 2;
  for (const n of nodes) n.x += shift;
  [...nodes]
    .sort((a, b) => b.y - a.y || a.x - b.x)
    .forEach((n, i, all) => (n.order = i / Math.max(1, all.length - 1)));
  return {
    nodes,
    chain: { x: chainX + shift, y: frame.stacked ? top - 112 : top, r },
  };
}
