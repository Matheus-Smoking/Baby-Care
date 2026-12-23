import { Mic } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { QUICK_EXAMPLES, QUICK_MAX, type QuickResult } from '@/domain/quick/parse';
import { Button } from '@/ui/button';
import { Sheet } from '@/ui/dialog';
import { TextField } from '@/ui/field';
import { dictate, dictationSupported } from './dictation';

type Understood = Extract<QuickResult, { ok: true }>;

interface QuickSheetProps {
  parse: (text: string) => QuickResult;
  /** Abre o formulário preenchido: nada é salvo aqui. */
  onUnderstood: (result: Understood) => void;
  onClose: () => void;
}

export function QuickSheet({ parse, onUnderstood, onClose }: QuickSheetProps) {
  const [text, setText] = useState('');
  const [question, setQuestion] = useState<string>();
  const [stop, setStop] = useState<(() => void) | null>(null);
  // Voltar pelo aparelho fecha a folha sem passar pelos botões: o microfone para junto.
  useEffect(() => () => stop?.(), [stop]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    stop?.();
    const result = parse(text);
    if (result.ok) onUnderstood(result);
    else setQuestion(result.question);
  };
  const listen = () => {
    setQuestion(undefined);
    const cancel = dictate({
      onText: (heard) => setText(heard.slice(0, QUICK_MAX)),
      onEnd: (problem) => {
        setStop(null);
        if (problem) setQuestion(problem);
      },
    });
    setStop(() => cancel);
  };
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title="Escrever o que aconteceu">
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <TextField
          label="Um registro por vez"
          value={text}
          maxLength={QUICK_MAX}
          autoComplete="off"
          enterKeyHint="go"
          error={question}
          onChange={setText}
        />
        <Button type="submit">Conferir</Button>
        {dictationSupported() && (
          <div>
            <Button
              variant="secondary"
              className="w-full"
              aria-pressed={stop !== null}
              onClick={stop ?? listen}
            >
              <Mic aria-hidden size={20} />
              {stop ? 'Ouvindo. Toque para parar' : 'Ditar'}
            </Button>
            <p className="mt-1.5 text-sm text-muted">
              Ao ditar, o navegador pode enviar o áudio para a empresa que o faz. O Baby Care não
              recebe nem guarda o áudio.
            </p>
          </div>
        )}
        <div className="text-sm text-muted">
          <p>Exemplos:</p>
          <ul className="list-disc pl-5">
            {QUICK_EXAMPLES.map((example) => (
              <li key={example}>{example}</li>
            ))}
          </ul>
          <p className="mt-2">A frase é lida neste aparelho. Você confere antes de salvar.</p>
        </div>
      </form>
    </Sheet>
  );
}
