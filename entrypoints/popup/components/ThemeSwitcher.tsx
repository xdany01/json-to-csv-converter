import type { JSX } from 'react';
import { THEME_PREFERENCES, type ThemePreference } from '@/utils/theme';
import { MonitorIcon, MoonIcon, SunIcon } from './icons';

const LABELS: Record<ThemePreference, string> = {
  system: 'Sistema',
  light: 'Claro',
  dark: 'Oscuro',
};

const ICONS: Record<ThemePreference, JSX.Element> = {
  system: <MonitorIcon />,
  light: <SunIcon />,
  dark: <MoonIcon />,
};

interface Props {
  value: ThemePreference;
  onChange: (value: ThemePreference) => void;
}

export function ThemeSwitcher({ value, onChange }: Props) {
  return (
    <div className="theme-switcher" role="radiogroup" aria-label="Tema">
      {THEME_PREFERENCES.map((theme) => (
        <button
          key={theme}
          type="button"
          role="radio"
          aria-checked={value === theme}
          aria-label={`Tema ${LABELS[theme].toLowerCase()}`}
          title={`Tema: ${LABELS[theme]}`}
          className={`theme-option${value === theme ? ' selected' : ''}`}
          onClick={() => onChange(theme)}
        >
          {ICONS[theme]}
        </button>
      ))}
    </div>
  );
}
