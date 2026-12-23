import { GUIDES, GUIDES_REVIEWED } from '@/domain/guides/guides';
import { fullDate } from '@/domain/time/period';
import { Card } from '@/ui/card';
import { GuideSources } from './sources';

export function GuidesScreen() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Guias</h1>
      <p className="text-muted">
        Resumos curtos, conferidos com as fontes em {fullDate(GUIDES_REVIEWED)}. Funcionam sem
        internet e não substituem o pediatra.
      </p>
      {GUIDES.map(({ id, title, points, sources }) => (
        <Card key={id}>
          <section aria-label={title} className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">{title}</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <GuideSources ids={sources} />
          </section>
        </Card>
      ))}
    </div>
  );
}
