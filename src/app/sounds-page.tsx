import { GUIDES, SOURCES } from '@/domain/guides/guides';
import { SoundsScreen } from '@/features/sounds/sounds-screen';
import { SourceLink, Sources } from '@/ui/source-link';
import { deviceTimeZone } from './use-now';

export default function SoundsPage() {
  const ids = GUIDES.find(({ id }) => id === 'ruido')?.sources ?? [];
  return (
    <SoundsScreen
      timeZone={deviceTimeZone()}
      sources={
        <div className="text-sm text-muted">
          <Sources>
            {ids.map((id) => (
              <SourceLink key={id} {...SOURCES[id]} />
            ))}
          </Sources>
        </div>
      }
    />
  );
}
