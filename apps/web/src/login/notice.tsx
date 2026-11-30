import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icons/icon.tsx';

interface Props {
  tone: 'info' | 'bad';
  icon: IconName;
  title: string;
  children: ReactNode;
}

/** Box with an icon, a bold title and a line of text. Errors are announced at once (alert). */
export function Notice({ tone, icon, title, children }: Props) {
  return (
    <div
      className={tone === 'bad' ? 'notice notice--bad' : 'notice'}
      role={tone === 'bad' ? 'alert' : 'status'}
    >
      <Icon name={icon} />
      <div>
        <p className="notice-title">{title}</p>
        <p>{children}</p>
      </div>
    </div>
  );
}
