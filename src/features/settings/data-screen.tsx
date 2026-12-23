import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { plural } from '@/domain/events/describe';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Sheet, TypedConfirmDialog } from '@/ui/dialog';

export type ExportFormat = 'json' | 'csv';
export interface RestorePreview {
  exportedAt: string;
  children: { name: string; isNew: boolean; missing: number; existing: number }[];
  invalid: number;
  /** Grava e informa quantos registros já foram. */
  run: (onProgress: (saved: number) => void) => Promise<void>;
}

interface DataScreenProps {
  online: boolean;
  childName: string | null;
  editable: boolean;
  isOwner: boolean;
  /** Há outras pessoas na família. */
  shared: boolean;
  lastBackup: string | null;
  /** Devolve um aviso, se algo ficou de fora. */
  onExport: (format: ExportFormat) => Promise<string | null>;
  /** Devolve a prévia ou o motivo da recusa. */
  onOpenBackup: (file: File) => Promise<RestorePreview | string>;
  onEraseChild: () => void;
  onEraseFamily: () => void;
  onEraseAccount: () => void;
}

const FAILED = 'Não foi possível concluir. Confira a internet e tente de novo.';

export function DataScreen(props: DataScreenProps) {
  const { online, childName, editable, isOwner, shared } = props;
  const [erasing, setErasing] = useState<'child' | 'family' | 'account' | null>(null);
  const close = (open: boolean) => !open && setErasing(null);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Seus dados</h1>
      {!online && (
        <p role="status" className="rounded-2xl bg-sunken px-4 py-3">
          Conecte-se à internet para usar esta tela.
        </p>
      )}
      <Backup {...props} />
      {editable && <Restore {...props} />}
      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Excluir</h2>
        <p className="text-muted">
          Não tem volta. Baixe um backup antes, se quiser guardar os registros. O Google vai pedir
          para você confirmar a conta.
        </p>
        {isOwner && childName && (
          <Button variant="secondary" disabled={!online} onClick={() => setErasing('child')}>
            Apagar {childName}
          </Button>
        )}
        {isOwner && (
          <Button variant="secondary" disabled={!online} onClick={() => setErasing('family')}>
            Apagar a família
          </Button>
        )}
        {isOwner && shared ? (
          <p className="text-sm text-muted">
            Para excluir só a sua conta, passe antes a responsabilidade a outra pessoa em{' '}
            <Link
              to="/ajustes/familia"
              className="inline-flex min-h-12 min-w-12 items-center text-accent underline underline-offset-4"
            >
              Família e convites
            </Link>
            .
          </p>
        ) : (
          <Button variant="secondary" disabled={!online} onClick={() => setErasing('account')}>
            Excluir minha conta
          </Button>
        )}
      </Card>
      <TypedConfirmDialog
        open={erasing === 'child'}
        onOpenChange={close}
        title={`Apagar ${childName}?`}
        description="Apaga o perfil, a foto e todos os registros desta criança, para toda a família."
        confirmLabel="Apagar para sempre"
        onConfirm={props.onEraseChild}
      />
      <TypedConfirmDialog
        open={erasing === 'family'}
        onOpenChange={close}
        title="Apagar a família?"
        description="Apaga todas as crianças, fotos, registros e convites, para todas as pessoas. Sua conta continua e pode começar de novo."
        confirmLabel="Apagar para sempre"
        onConfirm={props.onEraseFamily}
      />
      <TypedConfirmDialog
        open={erasing === 'account'}
        onOpenChange={close}
        title="Excluir sua conta?"
        description={
          isOwner
            ? 'Apaga a família inteira, com todas as crianças e registros, e o seu acesso ao Baby Care. Sua conta Google não muda.'
            : 'Você sai da família e perde o acesso. Os registros que você fez continuam com ela, sem o seu nome. Sua conta Google não muda.'
        }
        confirmLabel="Excluir para sempre"
        onConfirm={props.onEraseAccount}
      />
    </div>
  );
}

function Backup({ online, lastBackup, onExport }: DataScreenProps) {
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const run = async (format: ExportFormat) => {
    setBusy(format);
    setMessage(null);
    try {
      setMessage(await onExport(format));
    } catch {
      setMessage(FAILED);
    }
    setBusy(null);
  };
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold">Guardar uma cópia</h2>
      <p className="text-muted">
        O backup serve para restaurar aqui depois. A planilha abre no Excel ou no Google Planilhas.
        Os arquivos não têm senha: guarde em lugar seguro.
      </p>
      <Button disabled={!online || busy !== null} onClick={() => void run('json')}>
        {busy === 'json' ? 'Preparando…' : 'Baixar backup'}
      </Button>
      <Button
        variant="secondary"
        disabled={!online || busy !== null}
        onClick={() => void run('csv')}
      >
        {busy === 'csv' ? 'Preparando…' : 'Baixar planilha'}
      </Button>
      {message && <p role="alert">{message}</p>}
      <p className="text-sm text-muted">
        {lastBackup
          ? `Último backup neste aparelho: ${lastBackup}.`
          : 'Nenhum backup feito neste aparelho.'}{' '}
        Cronômetros em andamento não entram.
      </p>
    </Card>
  );
}

function Restore({ online, onOpenBackup }: DataScreenProps) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const total = preview?.children.reduce((sum, { missing }) => sum + missing, 0) ?? 0;
  const nothing = total === 0 && !preview?.children.some(({ isNew }) => isNew);

  const open = async (file: File | undefined) => {
    if (!file) return;
    setMessage('Lendo o arquivo…');
    try {
      const result = await onOpenBackup(file);
      if (typeof result === 'string') setMessage(result);
      else {
        setMessage(null);
        setPreview(result);
      }
    } catch {
      setMessage(FAILED);
    }
  };
  const run = async () => {
    if (!preview) return;
    setSaved(0);
    try {
      await preview.run((count) => setSaved((n) => (n ?? 0) + count));
      setMessage(`Backup restaurado: ${plural(total, 'registro', 'registros')}.`);
    } catch {
      setMessage(
        'A restauração parou no meio. Abra o arquivo de novo para continuar: nada será duplicado.',
      );
    }
    setPreview(null);
    setSaved(null);
  };

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold">Restaurar um backup</h2>
      <p className="text-muted">
        Acrescenta só o que falta. Nada do que já existe é alterado, e você confere antes.
      </p>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Arquivo de backup"
        onChange={(event) => {
          void open(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <Button variant="secondary" disabled={!online} onClick={() => input.current?.click()}>
        Escolher arquivo
      </Button>
      {message && <p role="status">{message}</p>}
      <Sheet
        open={preview !== null}
        onOpenChange={(next) => !next && saved === null && setPreview(null)}
        title="Restaurar este backup?"
      >
        {preview && (
          <div className="flex flex-col gap-4">
            <p className="text-muted">Feito em {preview.exportedAt}.</p>
            <ul className="flex flex-col gap-2">
              {preview.children.map(({ name, isNew, missing, existing }, index) => (
                <li key={index} className="rounded-2xl bg-sunken px-4 py-3">
                  <b>{name}</b>
                  {isNew && ' (será criada)'}
                  <span className="block text-sm text-muted">
                    {plural(missing, 'registro a acrescentar', 'registros a acrescentar')}
                    {existing > 0 && ` · ${existing} já existem`}
                  </span>
                </li>
              ))}
            </ul>
            {preview.invalid > 0 && (
              <p role="alert">
                {plural(preview.invalid, 'registro inválido', 'registros inválidos')} no arquivo não{' '}
                {preview.invalid === 1 ? 'será restaurado' : 'serão restaurados'}.
              </p>
            )}
            <p className="text-sm text-muted">
              Você aparecerá como autor dos registros restaurados.
            </p>
            <Button disabled={nothing || saved !== null} onClick={() => void run()}>
              {saved !== null
                ? `Restaurando: ${saved} de ${total}`
                : nothing
                  ? 'Nada a restaurar'
                  : 'Restaurar'}
            </Button>
          </div>
        )}
      </Sheet>
    </Card>
  );
}
