'use client';

import { buildTree, type TreeNode } from '@hrms/domain';
import { cn } from '@hrms/ui-web';
import { CornerDownRight } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';

export interface HierarchyTreeProps<T> {
  /** Accessible name of the tree. */
  label: string;
  items: readonly T[];
  idOf: (item: T) => string;
  parentOf: (item: T) => string | null;
  /** Sibling order. */
  compare?: (a: T, b: T) => number;
  /** The node's main content (name, link…). */
  renderItem: (item: T) => ReactNode;
  /** Right-aligned extras (counts, badges, actions). */
  renderMeta?: (item: T) => ReactNode;
  className?: string;
}

/**
 * Read-only hierarchy (departments, designations) as nested lists: each level is indented
 * with a guide line, so the structure is visible without color and readable by screen
 * readers as nested lists.
 */
export function HierarchyTree<T>({
  label,
  items,
  idOf,
  parentOf,
  compare,
  renderItem,
  renderMeta,
  className,
}: HierarchyTreeProps<T>) {
  const roots = useMemo(
    () => buildTree(items, idOf, parentOf, compare),
    [items, idOf, parentOf, compare],
  );

  const renderNodes = (nodes: TreeNode<T>[], nested: boolean) => (
    <ul
      className={cn(nested && 'border-border ml-4 border-l pl-3')}
      {...(nested ? {} : { 'aria-label': label })}
    >
      {nodes.map((node) => (
        <li key={idOf(node.item)}>
          <div className="hover:bg-elevated flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5">
            {nested ? (
              <CornerDownRight aria-hidden className="text-muted-foreground size-4 shrink-0" />
            ) : null}
            <div className="min-w-0 flex-1">{renderItem(node.item)}</div>
            {renderMeta ? (
              <div className="flex shrink-0 items-center gap-2">{renderMeta(node.item)}</div>
            ) : null}
          </div>
          {node.children.length > 0 ? renderNodes(node.children, true) : null}
        </li>
      ))}
    </ul>
  );

  return <div className={cn('text-sm', className)}>{renderNodes(roots, false)}</div>;
}
