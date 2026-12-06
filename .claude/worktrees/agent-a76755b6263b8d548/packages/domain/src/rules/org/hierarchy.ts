/**
 * Parent/child hierarchies of reference data (departments, designations). Pure rules: the
 * caller passes a lookup of each node's current parent.
 */

/** Look up a node's parent (`null` = root, `undefined` = unknown node). */
export type ParentLookup<Id extends string> =
  ReadonlyMap<Id, Id | null> | ((id: Id) => Id | null | undefined);

/**
 * `true` when making `parentId` the parent of `nodeId` would create a cycle (A→B→A),
 * including a node being its own parent. A `null` parent never cycles.
 */
export function wouldCreateHierarchyCycle<Id extends string>(
  nodeId: Id,
  parentId: Id | null,
  parentOf: ParentLookup<Id>,
): boolean {
  const lookup = typeof parentOf === 'function' ? parentOf : (id: Id) => parentOf.get(id);
  const seen = new Set<Id>();
  let current: Id | null | undefined = parentId;
  while (current != null) {
    if (current === nodeId) return true;
    if (seen.has(current)) return false; // pre-existing cycle elsewhere; not caused by this change
    seen.add(current);
    current = lookup(current);
  }
  return false;
}

/** Every descendant of `rootId` (children, grandchildren, …), excluding `rootId` itself. */
export function descendantIds<Id extends string>(
  rootId: Id,
  nodes: readonly { id: Id; parentId: Id | null }[],
): Set<Id> {
  const children = new Map<Id, Id[]>();
  for (const node of nodes) {
    if (node.parentId === null) continue;
    const list = children.get(node.parentId) ?? [];
    list.push(node.id);
    children.set(node.parentId, list);
  }
  const result = new Set<Id>();
  const stack = [...(children.get(rootId) ?? [])];
  for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
    if (result.has(id) || id === rootId) continue;
    result.add(id);
    stack.push(...(children.get(id) ?? []));
  }
  return result;
}

export interface TreeNode<T> {
  item: T;
  /** 0 for roots. */
  depth: number;
  children: TreeNode<T>[];
}

/**
 * Build a forest from flat items. Items whose parent is missing (or filtered out) become
 * roots; cycles are broken by visiting each item once. Siblings follow `compare`.
 */
export function buildTree<T, Id extends string>(
  items: readonly T[],
  idOf: (item: T) => Id,
  parentOf: (item: T) => Id | null,
  compare?: (a: T, b: T) => number,
): TreeNode<T>[] {
  const ids = new Set(items.map(idOf));
  const byParent = new Map<Id | null, T[]>();
  for (const item of items) {
    const parent = parentOf(item);
    const key = parent !== null && ids.has(parent) && parent !== idOf(item) ? parent : null;
    const list = byParent.get(key) ?? [];
    list.push(item);
    byParent.set(key, list);
  }
  const visited = new Set<Id>();
  const build = (parent: Id | null, depth: number): TreeNode<T>[] => {
    const list = [...(byParent.get(parent) ?? [])];
    if (compare) list.sort(compare);
    const nodes: TreeNode<T>[] = [];
    for (const item of list) {
      const id = idOf(item);
      if (visited.has(id)) continue;
      visited.add(id);
      nodes.push({ item, depth, children: build(id, depth + 1) });
    }
    return nodes;
  };
  const roots = build(null, 0);
  // Items caught in a parent cycle are unreachable from a root: surface them as roots.
  for (const item of items) {
    const id = idOf(item);
    if (!visited.has(id)) {
      visited.add(id);
      roots.push({ item, depth: 0, children: build(id, 1) });
    }
  }
  return roots;
}
