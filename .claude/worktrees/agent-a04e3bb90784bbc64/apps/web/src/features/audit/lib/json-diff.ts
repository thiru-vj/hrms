import type { AuditChange, JsonValue } from '@hrms/domain';

export type DiffStatus = 'added' | 'removed' | 'changed' | 'unchanged';

/** One node of a structural diff between two JSON values. */
export type DiffNode =
  | {
      kind: 'value';
      status: DiffStatus;
      /** Absent for `added`. */
      before?: JsonValue;
      /** Absent for `removed`. */
      after?: JsonValue;
    }
  | {
      kind: 'object' | 'array';
      status: DiffStatus;
      children: DiffEntry[];
    };

export interface DiffEntry {
  key: string;
  node: DiffNode;
}

export interface DiffSummary {
  added: number;
  removed: number;
  changed: number;
}

type JsonObject = Record<string, JsonValue>;

function isObject(value: JsonValue | undefined): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function sameJson(a: JsonValue, b: JsonValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** A whole subtree that only exists on one side (or is identical on both). */
function uniform(value: JsonValue, status: DiffStatus): DiffNode {
  if (Array.isArray(value)) {
    return {
      kind: 'array',
      status,
      children: value.map((v, i) => ({ key: String(i), node: uniform(v, status) })),
    };
  }
  if (isObject(value)) {
    return {
      kind: 'object',
      status,
      children: Object.keys(value).map((k) => ({
        key: k,
        node: uniform(value[k] ?? null, status),
      })),
    };
  }
  if (status === 'added') return { kind: 'value', status, after: value };
  if (status === 'removed') return { kind: 'value', status, before: value };
  return { kind: 'value', status, before: value, after: value };
}

/**
 * Structural diff of two JSON values. Objects are compared key by key (keys of `before`
 * first, then new ones), arrays index by index; anything else is a leaf that is either
 * unchanged or changed. `undefined` on a side means "does not exist" (added / removed).
 */
export function diffJson(before: JsonValue | undefined, after: JsonValue | undefined): DiffNode {
  if (before === undefined && after === undefined) return uniform(null, 'unchanged');
  if (before === undefined) return uniform(after ?? null, 'added');
  if (after === undefined) return uniform(before, 'removed');

  if (isObject(before) && isObject(after)) {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
    const children = keys.map((key) => ({
      key,
      node: diffJson(
        Object.hasOwn(before, key) ? before[key] : undefined,
        Object.hasOwn(after, key) ? after[key] : undefined,
      ),
    }));
    return {
      kind: 'object',
      status: children.every((c) => c.node.status === 'unchanged') ? 'unchanged' : 'changed',
      children,
    };
  }

  if (Array.isArray(before) && Array.isArray(after)) {
    const length = Math.max(before.length, after.length);
    const children = Array.from({ length }, (_, i) => ({
      key: String(i),
      node: diffJson(
        i < before.length ? before[i] : undefined,
        i < after.length ? after[i] : undefined,
      ),
    }));
    return {
      kind: 'array',
      status: children.every((c) => c.node.status === 'unchanged') ? 'unchanged' : 'changed',
      children,
    };
  }

  return {
    kind: 'value',
    status: sameJson(before, after) ? 'unchanged' : 'changed',
    before,
    after,
  };
}

/** Count changed leaves (an added / removed subtree counts once). */
export function summarizeDiff(node: DiffNode): DiffSummary {
  const summary: DiffSummary = { added: 0, removed: 0, changed: 0 };
  const visit = (n: DiffNode): void => {
    if (n.status === 'unchanged') return;
    if (n.status === 'added' || n.status === 'removed') {
      summary[n.status] += 1;
      return;
    }
    if (n.kind === 'value') {
      summary.changed += 1;
      return;
    }
    for (const child of n.children) visit(child.node);
  };
  visit(node);
  return summary;
}

/**
 * Before / after snapshots from audit `changes`. A field whose `before` is `null` was added
 * (it is left out of `before`), one whose `after` is `null` was removed.
 */
export function changesToSnapshots(changes: readonly AuditChange[]): {
  before: JsonObject;
  after: JsonObject;
} {
  const before: JsonObject = {};
  const after: JsonObject = {};
  for (const change of changes) {
    if (change.before !== null) before[change.field] = change.before;
    if (change.after !== null) after[change.field] = change.after;
  }
  return { before, after };
}
