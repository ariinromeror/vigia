import { useEffect, useRef, useState } from 'react';
import { chooseTheme } from '../../theme/apply-theme.ts';
import type { Theme } from '../../theme/pick-theme.ts';
import { useTheme } from '../../theme/use-theme.ts';

/** How long the lamp flickers and the beam turns after a flip (matches the CSS). */
const MOVING_MS = 1000;

/** The lamp is the theme switch: it flips and remembers the theme like the old selector did. */
export function useLamp() {
  const theme = useTheme();
  const [used, setUsed] = useState(false);
  const [moving, setMoving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  function flip() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    chooseTheme(next);
    setUsed(true);
    setMoving(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setMoving(false);
    }, MOVING_MS);
  }

  return { theme, used, moving, flip };
}
