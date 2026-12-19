import { useTranslation } from 'react-i18next';
import type { Theme } from '../theme/pick-theme.ts';
import { fadeToTheme } from '../theme/theme-store.ts';
import { useTheme } from '../theme/use-theme.ts';
import { SegmentedControl } from './segmented-control.tsx';

export function ThemeSwitch({ fill = false }: { fill?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <SegmentedControl
      label={t('preferences.theme')}
      options={[
        { value: 'light', label: t('preferences.themes.light') },
        { value: 'dark', label: t('preferences.themes.dark') },
      ]}
      value={theme}
      fill={fill}
      onChange={(value) => {
        const next: Theme = value === 'dark' ? 'dark' : 'light';
        fadeToTheme(next);
      }}
    />
  );
}
