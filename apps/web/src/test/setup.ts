import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// findBy*/waitFor default to 1 s. Screens backed by the real mock adapter can need longer when
// `pnpm test` runs every package in parallel, so wait up to 5 s before failing.
configure({ asyncUtilTimeout: 5_000 });

// jsdom has no matchMedia; next-themes and responsive hooks need it.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })),
});

/* Other jsdom gaps that Radix primitives (menus, popovers, scroll areas) and cmdk rely on. */
const noop = (): void => undefined;

class ResizeObserverStub {
  observe = noop;
  unobserve = noop;
  disconnect = noop;
}

globalThis.ResizeObserver = ResizeObserverStub;
Element.prototype.scrollIntoView = noop;
Element.prototype.hasPointerCapture = () => false;
Element.prototype.releasePointerCapture = noop;

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.className = '';
  document.documentElement.removeAttribute('style');
});
