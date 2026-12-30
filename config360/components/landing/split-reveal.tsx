'use client';

/**
 * Splits a heading into words and reveals each one with a mask-slide.
 * The static text is rendered inline so screen readers and no-JS read it whole.
 */
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';

export function SplitReveal({ children, className = '', delay = 0 }: { children: string; className?: string; delay?: number }) {
  const root = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(root.current!.querySelectorAll('[data-word] > span'), {
        yPercent: 110,
        duration: 1,
        ease: 'expo.out',
        stagger: 0.06,
        delay,
      });
    });
    return () => media.revert();
  }, [delay]);

  const words = children.split(' ');
  return (
    <span ref={root} className={className}>
      {words.map((word, i) => (
        <span key={i} data-word className="relative inline-block overflow-hidden pb-[0.08em] leading-[0.98] align-top">
          <span className="inline-block will-change-transform">{word}</span>
          {i < words.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </span>
  );
}
