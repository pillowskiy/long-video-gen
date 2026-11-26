import { type RefObject, useEffect, useState } from 'react';

// A few pixels of slack: snapping and fractional pixels leave a strip a little off its very ends.
const SLACK = 6;

/** Whether a horizontal strip has more to either side, and paging it by most of its width. */
export function useStripScroll(strip: RefObject<HTMLElement | null>) {
  const [ends, setEnds] = useState({ back: false, forward: false });

  useEffect(() => {
    const element = strip.current;
    if (!element) return;

    const measure = () =>
      setEnds({
        back: element.scrollLeft > SLACK,
        forward: element.scrollLeft + element.clientWidth < element.scrollWidth - SLACK,
      });
    measure();

    const resized = new ResizeObserver(measure);
    resized.observe(element);
    element.addEventListener('scroll', measure, { passive: true });
    return () => {
      resized.disconnect();
      element.removeEventListener('scroll', measure);
    };
  }, [strip]);

  const page = (direction: 1 | -1) => {
    const element = strip.current;
    element?.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: 'smooth' });
  };

  return { ...ends, page };
}
