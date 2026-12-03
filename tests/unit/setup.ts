import '@testing-library/jest-dom/vitest';
import '@/i18n';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
afterEach(() => cleanup());

class TestMediaQueryList extends window.EventTarget implements MediaQueryList {
  readonly media: string;
  readonly matches: boolean;
  onchange: MediaQueryList['onchange'] = null;

  constructor(query: string) {
    super();
    this.media = query;
    this.matches = /^\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)$/i.test(query.trim());
    this.addEventListener('change', (event) => {
      this.onchange?.call(this, event as MediaQueryListEvent);
    });
  }

  addListener(listener: MediaQueryList['onchange']) {
    this.addEventListener('change', listener as EventListener | null);
  }

  removeListener(listener: MediaQueryList['onchange']) {
    this.removeEventListener('change', listener as EventListener | null);
  }
}

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => new TestMediaQueryList(query),
  });
}

vi.stubGlobal(
  'IntersectionObserver',
  class MockIntersectionObserver {
    readonly root = null;
    readonly rootMargin = '';
    readonly thresholds = [0];
    disconnect() {}
    observe() {}
    takeRecords() {
      return [];
    }
    unobserve() {}
  },
);
