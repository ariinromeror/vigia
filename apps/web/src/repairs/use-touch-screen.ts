import { useState } from 'react';

/** True on a phone or tablet (the main pointer is a finger). A browser without matchMedia counts as a computer. */
export function useTouchScreen(): boolean {
  const [touch] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
  );
  return touch;
}
