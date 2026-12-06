import { describe, expect, it } from 'vitest';
import { NAV_GROUPS, groupNavigation, navigation } from './navigation';

describe('navigation', () => {
  it('has unique ids and hrefs', () => {
    expect(new Set(navigation.map((item) => item.id)).size).toBe(navigation.length);
    expect(new Set(navigation.map((item) => item.href)).size).toBe(navigation.length);
  });

  it('uses permission names in the resource:action[:scope] format', () => {
    for (const item of navigation) {
      if (item.requiredPermission !== null) {
        expect(item.requiredPermission).toMatch(/^[a-z-]+:[a-z-]+(:[a-z-]+)?$/);
      }
    }
  });

  it('groups items in the configured group order', () => {
    const sections = groupNavigation(navigation);
    expect(sections.map((section) => section.group)).toEqual([...NAV_GROUPS]);
    expect(sections.flatMap((section) => section.items)).toHaveLength(navigation.length);
  });

  it('drops items the filter rejects and empty groups', () => {
    const sections = groupNavigation(navigation, (item) => item.requiredPermission === null);
    expect(sections.map((section) => section.group)).toEqual(['Overview', 'Time']);
  });
});
