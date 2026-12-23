import { useNavigate } from 'react-router';
import { Button } from '@/ui/button';

const protectedFromAbuse = Boolean(import.meta.env.VITE_RECAPTCHA_SITE_KEY);

const sections = [
  {
    title: 'O que guardamos',
    text: 'Nome e e-mail da sua conta Google. Da criança: nome ou apelido, nascimento e, se você quiser, data prevista do parto, sexo e foto. Depois, os registros que você fizer: sono, alimentação, ordenha, fraldas, atividades, contrações, medidas, temperatura, remédios, sintomas, conquistas e fotos. Também a rotina e o plano de sono, se você montar; as respostas sobre saúde do plano não são guardadas. As fotos são reduzidas e perdem o local antes de sair do aparelho. Ao convidar alguém, guardamos o e-mail da pessoa até ela entrar, você cancelar ou criar outro convite depois de vencido.',
  },
  {
    title: 'Para quê',
    text: 'Somente para mostrar a rotina da criança a quem cuida dela. Não há anúncios, estatísticas de uso nem venda de dados.',
  },
  {
    title: 'Onde ficam e quem vê',
    text: 'No Firebase, serviço do Google. O banco fica em São Paulo. Só membros da sua família veem os registros pelo aplicativo, com o nome de quem registrou. Quem administra o projeto no Firebase também tem acesso técnico a eles.',
  },
  {
    title: 'No aparelho',
    text: 'Uma cópia fica no navegador para funcionar sem internet. Ela é apagada quando você sai da conta. Em aparelho compartilhado, marque a opção na tela de entrada. As escolhas de lembretes e as descobertas dispensadas ficam só no aparelho. Se você usar o ditado, o navegador pode enviar o áudio para a empresa que o faz; o Baby Care recebe só o texto.',
  },
  {
    title: 'Seus direitos',
    text: 'Você pode corrigir os dados no perfil. Em Ajustes, dá para baixar uma cópia e excluir a criança, a família ou a sua conta. Quem sai da família deixa os registros que fez, sem o nome. Outros aparelhos apagam a cópia deles quando se conectam e a pessoa confirma.',
  },
  ...(protectedFromAbuse
    ? [
        {
          title: 'Proteção contra abuso',
          text: 'Usamos o reCAPTCHA, do Google, para confirmar que os acessos vêm deste aplicativo. Ele analisa informações do navegador.',
        },
      ]
    : []),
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
