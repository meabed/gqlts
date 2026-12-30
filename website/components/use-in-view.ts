import { type RefObject, useEffect, useState } from 'react';

/** True once the element is on screen. Stays false when the visitor prefers reduced motion. */
export function useAnimateInView(ref: RefObject<Element | null>): boolean {
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!ref.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setIsActive(true);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);

  return isActive;
}
