import { LanguageSwitch } from './language-switch.tsx';
import { ThemeSwitch } from './theme-switch.tsx';

/** Language and theme at the foot of the menu, always within reach. */
export function MenuPreferences() {
  return (
    <div className="menu-prefs">
      <LanguageSwitch fill />
      <ThemeSwitch fill />
    </div>
  );
}
