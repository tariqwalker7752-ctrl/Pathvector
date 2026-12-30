'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/** Draws the rules above each child of a sequence, in order, as it scrolls into view. Text never moves. */
export function DrawRules({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add(
      '(prefers-reduced-motion: no-preference)',
      () => {
        gsap.from('[data-rule]', {
          scaleX: 0,
          transformOrigin: 'left',
          duration: 0.6,
          ease: 'power2.inOut',
          stagger: 0.35,
          scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
        });
      },
      root,
    );
    return () => media.revert();
  }, []);

  return (
    <ol ref={root} className={className}>
      {children}
    </ol>
  );
}
