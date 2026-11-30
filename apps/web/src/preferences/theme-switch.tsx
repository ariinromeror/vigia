import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { chooseTheme } from '../theme/apply-theme.ts';
import type { Theme } from '../theme/pick-theme.ts';
import { SegmentedControl } from './segmented-control.tsx';

export function ThemeSwitch() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
  );
  return (
    <SegmentedControl
      label={t('preferences.theme')}
      options={[
        { value: 'light', label: t('preferences.themes.light') },
        { value: 'dark', label: t('preferences.themes.dark') },
      ]}
      value={theme}
      onChange={(value) => {
        const next: Theme = value === 'dark' ? 'dark' : 'light';
        chooseTheme(next);
        setTheme(next);
      }}
    />
  );
}
