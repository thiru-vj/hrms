import { describe, expect, it } from 'vitest';
import { buildTree, descendantIds, wouldCreateHierarchyCycle } from './hierarchy';

const parents = new Map<string, string | null>([
  ['a', null],
  ['b', 'a'],
  ['c', 'b'],
  ['d', null],
]);

describe('wouldCreateHierarchyCycle', () => {
  it('rejects a node as its own parent', () => {
    expect(wouldCreateHierarchyCycle('a', 'a', parents)).toBe(true);
  });

  it('rejects a descendant as the parent', () => {
    expect(wouldCreateHierarchyCycle('a', 'c', parents)).toBe(true);
    expect(wouldCreateHierarchyCycle('b', 'c', parents)).toBe(true);
  });

  it('allows unrelated parents and null', () => {
    expect(wouldCreateHierarchyCycle('a', 'd', parents)).toBe(false);
    expect(wouldCreateHierarchyCycle('c', 'a', parents)).toBe(false);
    expect(wouldCreateHierarchyCycle('a', null, parents)).toBe(false);
  });

  it('accepts a function lookup and ignores pre-existing cycles elsewhere', () => {
    const loop = new Map<string, string | null>([
      ['x', 'y'],
      ['y', 'x'],
    ]);
    expect(wouldCreateHierarchyCycle<string>('z', 'x', (id) => loop.get(id))).toBe(false);
  });
});

describe('descendantIds', () => {
  it('collects children transitively', () => {
    const nodes = [...parents].map(([id, parentId]) => ({ id, parentId }));
    expect([...descendantIds('a', nodes)].sort()).toEqual(['b', 'c']);
    expect(descendantIds('d', nodes).size).toBe(0);
  });
});

describe('buildTree', () => {
  const items = [
    { id: 'c', parent: 'b' },
    { id: 'b', parent: 'a' },
    { id: 'a', parent: null },
    { id: 'd', parent: null },
    { id: 'orphan', parent: 'missing' },
  ];

  it('nests children with depth and keeps orphans as roots', () => {
    const tree = buildTree(
      items,
      (i) => i.id,
      (i) => i.parent,
      (x, y) => x.id.localeCompare(y.id),
    );
    expect(tree.map((n) => n.item.id)).toEqual(['a', 'd', 'orphan']);
    expect(tree[0]?.children[0]?.item.id).toBe('b');
    expect(tree[0]?.children[0]?.children[0]?.depth).toBe(2);
  });

  it('surfaces items caught in a cycle', () => {
    const tree = buildTree(
      [
        { id: 'x', parent: 'y' },
        { id: 'y', parent: 'x' },
      ],
      (i) => i.id,
      (i) => i.parent,
    );
    expect(tree).toHaveLength(1);
    expect(tree[0]?.children).toHaveLength(1);
  });
});
