'use client';

import { useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';

/**
 * A control that leans toward the pointer. Jury members notice this on
 * everything they can touch; the pull is small so it reads as a response, not
 * a toy. Under reduced motion the control sits still.
 */
export function Magnetic({ children, className = '', as: Tag = 'span', strength = 0.3 }: { children: ReactNode; className?: string; as?: 'span' | 'div'; strength?: number }) {
  const ref = useRef<HTMLDivElement | HTMLSpanElement>(null);
  function move(e: React.PointerEvent) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) * strength;
    const y = (e.clientY - rect.top - rect.height / 2) * strength;
    gsap.to(ref.current, { x, y, duration: 0.3, ease: 'power3.out' });
  }
  function rest() {
    gsap.to(ref.current, { x: 0, y: 0, duration: 0.5, ease: 'elastic.out(1, 0.4)' });
  }
  return (
    <Tag
      onPointerMove={move}
      onPointerLeave={rest}
      className={`inline-block ${className}`}
    >
      <span ref={ref as React.RefObject<HTMLSpanElement>} className="inline-block will-change-transform">
        {children}
      </span>
    </Tag>
  );
}
