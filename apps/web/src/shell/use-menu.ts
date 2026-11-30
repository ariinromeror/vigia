import { useCallback, useEffect, useRef, useState } from 'react';

/** Open/closed state of the side menu on small screens, with the focus moves it needs. */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    menuButton.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    nav.current?.querySelector('a')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  const openMenu = useCallback(() => {
    setOpen(true);
  }, []);

  return { open, openMenu, close, menuButton, nav };
}
