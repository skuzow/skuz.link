import { afterEach, beforeEach, vi } from 'vitest';

/**
 * Stands in for IntersectionObserver, which happy-dom leaves as an empty stub
 * that never reports. Every observed element starts off screen until a test
 * scrolls something into view. Call it at a test file's top level: each test
 * gets a fresh stub, and happy-dom's comes back after it.
 */
export const setupFakeIntersectionObserver = () => {
  const observers = new Set<FakeIntersectionObserver>();

  class FakeIntersectionObserver implements IntersectionObserver {
    readonly root = null;
    readonly rootMargin = '0px';
    readonly scrollMargin = '0px';
    readonly thresholds = [0];
    readonly targets = new Set<Element>();

    constructor(private readonly callback: IntersectionObserverCallback) {
      observers.add(this);
    }

    observe(target: Element) {
      this.targets.add(target);
    }

    unobserve(target: Element) {
      this.targets.delete(target);
    }

    disconnect() {
      this.targets.clear();
      observers.delete(this);
    }

    takeRecords() {
      return [];
    }

    report(targets: Element[], isIntersecting: boolean) {
      if (!targets.length) return;

      this.callback(
        targets.map((target) => {
          const rect = target.getBoundingClientRect();

          return {
            target,
            isIntersecting,
            intersectionRatio: isIntersecting ? 1 : 0,
            boundingClientRect: rect,
            intersectionRect: rect,
            rootBounds: null,
            time: performance.now()
          };
        }),
        this
      );
    }
  }

  beforeEach(() => {
    observers.clear();
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // an observed element meets the view when it holds the element, or sits in it
  const setOnScreen = (element: Element, isIntersecting: boolean) => {
    for (const observer of [...observers])
      observer.report(
        [...observer.targets].filter(
          (target) => target.contains(element) || element.contains(target)
        ),
        isIntersecting
      );
  };

  return {
    /** Scrolls element into view, with everything around and inside it. */
    scrollIntoView: (element: Element) => setOnScreen(element, true),
    /** Scrolls element out of view, with everything around and inside it. */
    scrollOutOfView: (element: Element) => setOnScreen(element, false)
  };
};
