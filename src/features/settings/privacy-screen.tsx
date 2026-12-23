import { useNavigate } from 'react-router';
import { Button } from '@/ui/button';

const sections = [
  {
    title: 'O que guardamos',
    text: 'Nome e e-mail da sua conta Google. Da criança: nome ou apelido, nascimento e, se você quiser, data prevista do parto, sexo e foto. Depois, os registros que você fizer.',
  },
  {
    title: 'Para quê',
    text: 'Somente para mostrar a rotina da criança a quem cuida dela. Não há anúncios, estatísticas de uso nem venda de dados.',
  },
  {
    title: 'Onde ficam e quem vê',
    text: 'No Firebase, serviço do Google. O banco fica em São Paulo. Só membros da sua família veem os registros pelo aplicativo. Quem administra o projeto no Firebase também tem acesso técnico a eles.',
  },
  {
    title: 'No aparelho',
    text: 'Uma cópia fica no navegador para funcionar sem internet. Ela é apagada quando você sai da conta. Em aparelho compartilhado, marque a opção na tela de entrada.',
  },
  {
    title: 'Seus direitos',
    text: 'Você pode corrigir os dados no perfil. Exportar e excluir tudo pelo aplicativo ainda não está disponível. Até lá, peça a exclusão a quem administra o projeto.',
  },
  {
    title: 'Saúde',
    text: 'O Baby Care organiza registros e mostra estimativas. Ele não faz diagnóstico nem substitui o pediatra.',
  },
];

export function PrivacyScreen() {
  const navigate = useNavigate();
  return (
    <article className="mx-auto flex max-w-prose flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Como seus dados são usados</h1>
      {sections.map(({ title, text }) => (
        <section key={title}>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="mt-1 text-muted">{text}</p>
        </section>
      ))}
      <Button variant="secondary" className="self-start" onClick={() => void navigate(-1)}>
        Voltar
      </Button>
    </article>
  );
}
