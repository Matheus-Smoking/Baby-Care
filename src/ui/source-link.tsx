/** Fonte de uma informação de saúde. Abre fora do aplicativo. */
export function SourceLink({ name, url }: { name: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-12 min-w-12 items-center text-accent underline underline-offset-4"
    >
      {name}
    </a>
  );
}
