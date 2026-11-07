import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '../theme';

const themeChoices: Array<{ value: ThemePreference; label: string; icon: typeof Monitor }> = [
  { value: 'auto', label: 'Auto', icon: Monitor },
  { value: 'light', label: 'Terang', icon: Sun },
  { value: 'dark', label: 'Gelap', icon: Moon },
];

export function ThemeControl() {
  const { preference, setPreference } = useTheme();
  return <div className="theme-control" role="group" aria-label="Tema tampilan">
    {themeChoices.map(({ value, label, icon: Icon }) => <button
      key={value}
      type="button"
      className={preference === value ? 'active' : ''}
      onClick={() => setPreference(value)}
      aria-pressed={preference === value}
      title={`Tema ${label.toLowerCase()}`}
    >
      <Icon size={14} /><span>{label}</span>
    </button>)}
  </div>;
}
