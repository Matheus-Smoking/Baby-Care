import { Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import { normalizeEmail, type InviteRole } from '@/domain/family/invite';
import { Button } from '@/ui/button';
import { Field, inputClass, TextField } from '@/ui/field';
import { SegmentedControl } from '@/ui/segmented-control';
import { useToast } from '@/ui/toast';

export const roleOptions = [
  { value: 'caregiver', label: 'Cuidador' },
  { value: 'viewer', label: 'Só acompanha' },
] as const;

export function InviteForm({ onInvite }: { onInvite: (email: string, role: InviteRole) => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<InviteRole>('caregiver');
  const [error, setError] = useState<string>();
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const valid = normalizeEmail(email);
        if (valid) onInvite(valid, role);
        else setError('Confira o e-mail.');
      }}
    >
      <TextField
        label="E-mail da conta Google"
        type="email"
        inputMode="email"
        autoComplete="off"
        value={email}
        error={error}
        onChange={(value) => {
          setEmail(value);
          setError(undefined);
        }}
      />
      <div>
        <SegmentedControl label="Acesso" options={roleOptions} value={role} onChange={setRole} />
        <p className="mt-2 text-sm text-muted">
          {role === 'caregiver'
            ? 'Registra, edita e exclui, como você. Só não gerencia a família.'
            : 'Vê tudo em tempo real, mas não altera nada.'}
        </p>
      </div>
      <Button type="submit">Criar convite</Button>
    </form>
  );
}

export function InviteLink({ url, email }: { url: string; email: string }) {
  const toast = useToast();
  const share = async () => {
    try {
      await navigator.share({
        title: 'Convite do Baby Care',
        text: `Convite para o Baby Care. Entre com a conta Google ${email}. O link vale por 72 horas.`,
        url,
      });
    } catch {
      // A pessoa fechou o menu de compartilhar.
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ message: 'Link copiado' });
    } catch {
      toast({ message: 'Não foi possível copiar. Selecione o link e copie.' });
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="break-words text-muted">
        Só funciona para <b>{email}</b>, uma única vez, por 72 horas. O Baby Care não envia e-mail:
        mande você mesmo.
      </p>
      <Field label="Link do convite">
        {(control) => (
          <input
            {...control}
            readOnly
            value={url}
            className={inputClass}
            onFocus={(event) => event.target.select()}
          />
        )}
      </Field>
      {'share' in navigator && (
        <Button onClick={() => void share()}>
          <Share2 aria-hidden size={20} />
          Compartilhar
        </Button>
      )}
      <Button variant="secondary" onClick={() => void copy()}>
        <Copy aria-hidden size={20} />
        Copiar link
      </Button>
    </div>
  );
}
