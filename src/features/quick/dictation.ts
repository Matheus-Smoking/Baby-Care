/** A parte da API de voz do navegador que usamos. Ela ainda não está nos tipos do TypeScript. */
interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}
type Constructor = new () => Recognition;

const recognition = (): Constructor | undefined => {
  const scope = window as {
    SpeechRecognition?: Constructor;
    webkitSpeechRecognition?: Constructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
};
export const dictationSupported = () => recognition() !== undefined;

const problems: Record<string, string> = {
  'not-allowed': 'O microfone não foi liberado. Você pode escrever ou usar o ditado do teclado.',
  'no-speech': 'Não ouvi nada. Tente de novo ou escreva.',
  network: 'O ditado precisa de internet. Você pode escrever.',
};

interface Handlers {
  onText: (text: string) => void;
  /** Com o motivo, se algo deu errado. */
  onEnd: (problem: string | null) => void;
}

/** Devolve como parar. O áudio nunca passa pelo aplicativo: só chega o texto. */
export function dictate({ onText, onEnd }: Handlers): () => void {
  const Recognizer = recognition();
  if (!Recognizer) {
    onEnd('Este navegador não tem ditado.');
    return () => undefined;
  }
  const session = new Recognizer();
  let problem: string | null = null;
  session.lang = 'pt-BR';
  session.interimResults = true;
  session.onresult = ({ results }) =>
    onText(
      Array.from(results)
        .map((result) => result[0]?.transcript ?? '')
        .join(' '),
    );
  session.onerror = ({ error }) => {
    if (error !== 'aborted')
      problem = problems[error] ?? 'O ditado não funcionou. Você pode escrever.';
  };
  session.onend = () => onEnd(problem);
  session.start();
  return () => session.abort();
}
