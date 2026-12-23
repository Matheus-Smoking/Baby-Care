import { SOURCES, type SourceId } from '@/domain/guides/guides';
import { SourceLink, Sources } from '@/ui/source-link';

export function GuideSources({ ids }: { ids: readonly SourceId[] }) {
  return (
    <div className="text-sm text-muted">
      <Sources>
        {ids.map((id) => (
          <SourceLink key={id} {...SOURCES[id]} />
        ))}
      </Sources>
    </div>
  );
}
