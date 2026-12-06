import * as uiWeb from '@hrms/ui-web';
import { describe, expect, it } from 'vitest';
import { GALLERY_CATEGORIES } from './catalog';

describe('design-system gallery catalog', () => {
  const listed = GALLERY_CATEGORIES.flatMap((category) => category.exports);

  it('lists every runtime export of @hrms/ui-web', () => {
    const missing = Object.keys(uiWeb).filter((name) => !listed.includes(name as never));
    expect(missing).toEqual([]);
  });

  it('lists each export once', () => {
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('only marks listed exports as internal', () => {
    for (const category of GALLERY_CATEGORIES) {
      for (const name of category.internal ?? []) {
        expect(category.exports).toContain(name);
      }
    }
  });
});
