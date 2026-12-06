import type { MaybeRefOrGetter } from 'vue';
import { litSection } from '~/lib/litSection';

const READING_LINE = 88;

const hashId = (hash: string) => {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
};

export const useLitSection = (ids: MaybeRefOrGetter<string[]>) => {
  const litId = ref<string | null>(null);

  let jumpId: string | null = null;
  let observer: IntersectionObserver | undefined;
  let frame = 0;

  const headings = () =>
    toValue(ids).flatMap((id) => document.getElementById(id) ?? []);

  const atEnd = () =>
    Math.ceil(window.scrollY + window.innerHeight) >=
    document.documentElement.scrollHeight;

  const update = () => {
    const elements = headings();
    const jump = elements.findIndex((element) => element.id === jumpId);
    const index = litSection({
      tops: elements.map((element) => element.getBoundingClientRect().top),
      line: READING_LINE,
      atEnd: atEnd(),
      jump: jump === -1 ? undefined : jump
    });

    litId.value = index === null ? null : (elements[index]?.id ?? null);
  };

  const schedule = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  };

  const landed = (id: string) => {
    const heading = document.getElementById(id);
    if (!heading) return false;

    const top = heading.getBoundingClientRect().top;
    const margin = Number.parseFloat(getComputedStyle(heading).scrollMarginTop);

    return Math.abs(top - margin) <= 1 || (top > margin && atEnd());
  };

  const onScroll = () => {
    if (jumpId !== null && !landed(jumpId)) jumpId = null;
    schedule();
  };

  const jumpTo = (id: string) => {
    jumpId = toValue(ids).includes(id) ? id : null;
    update();
  };

  // why: Back and Forward between two sections at the end of the page don't scroll, so the new hash is the only sign of the jump
  const onHashChange = () => jumpTo(hashId(window.location.hash));

  const observe = () => {
    observer?.disconnect();
    observer = new IntersectionObserver(schedule, {
      rootMargin: `-${READING_LINE}px 0px 0px 0px`,
      threshold: [0, 1]
    });
    for (const heading of headings()) observer.observe(heading);
    update();
  };

  watch(
    () => toValue(ids),
    () => {
      jumpId = null;
      observe();
    },
    { flush: 'post' }
  );

  onMounted(() => {
    onHashChange();
    observe();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('hashchange', onHashChange);
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('hashchange', onHashChange);
  });

  return { litId: readonly(litId), jumpTo };
};
