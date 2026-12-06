import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});

/* jsdom gaps that Radix primitives and cmdk rely on. */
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

window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: noop,
    removeEventListener: noop,
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;
