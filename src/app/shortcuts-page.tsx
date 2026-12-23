import { ShortcutsScreen } from '@/features/care/shortcuts-screen';
import type { ChildPageProps } from './child-page';
import { useChildSettings } from './use-child-settings';

export default function ShortcutsPage({ scope, child, editable }: ChildPageProps) {
  const save = useChildSettings(scope, child);
  return (
    <ShortcutsScreen
      settings={child.careSettings}
      editable={editable}
      onSave={(careSettings) => save({ careSettings }, 'Atalhos salvos')}
    />
  );
}
