import { SegmentedControl } from '@/ui/segmented-control';
import { setTheme, useTheme } from './theme';

const options = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
  { value: 'night', label: 'Noite' },
] as const;

export function ThemePicker() {
  return <SegmentedControl label="Tema" options={options} value={useTheme()} onChange={setTheme} />;
}
