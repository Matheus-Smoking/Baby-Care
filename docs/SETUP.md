# Configuração dos serviços externos

Os itens abaixo dependem das suas contas e devem ser feitos por você. O plano e a região do banco já foram aprovados. Nomes de menus podem variar.

Nunca envie senha, conta de serviço ou chave privada pelo chat ou pelo repositório.

## 1. Criar o projeto Firebase

1. Acesse o [console do Firebase](https://console.firebase.google.com/) e crie um projeto.
2. **Desative o Google Analytics.**
3. Mantenha o plano **Spark** (gratuito), sem cartão.
4. Em **Configurações do projeto → Seus apps**, adicione um app **Web**. Não ative o Firebase Hosting.
5. Guarde a configuração exibida para o passo 5.

## 2. Ativar o login Google

1. **Authentication → Começar → Método de login → Google → Ativar**.
2. Defina o nome público e o e-mail de suporte. Eles podem aparecer na tela de consentimento.
3. Em **Authentication → Configurações → Domínios autorizados**, adicione:
   - `matheus-smoking.github.io`
   - `localhost`, apenas se for testar o login real localmente.
4. Informe só o domínio, sem `https://` nem `/Baby-Care`.

O Firebase cria o cliente OAuth. O app pede apenas nome, e-mail e foto. Se a tela de consentimento no Google Cloud estiver em modo de teste, inclua os e-mails da família ou publique-a.

## 3. Criar o Firestore

1. **Firestore Database → Criar banco**, edição Standard.
2. Região: `southamerica-east1` (São Paulo). **Irreversível.**
3. Inicie em **modo de produção**, que bloqueia tudo. Nunca use o modo de teste.
4. **Publique as regras do app:** abra a aba **Regras**, apague tudo, cole o conteúdo de [`firebase/firestore.rules`](../firebase/firestore.rules) e clique em **Publicar**. Repita sempre que esse arquivo mudar; o status avisa.

## 4. Liberar seu acesso

Na aba **Dados** do Firestore:

1. **Iniciar coleção**, com o ID `access`.
2. No **ID do documento**, digite seu e-mail Google em minúsculas.
3. Campo `enabled`, tipo **boolean**, valor `true`. Salve.

Os outros cuidadores entrarão por convite no app (F3).

Mudar `enabled` para `false` só impede **criar** família. Para bloquear quem já tem uma, desative a conta em **Authentication → Usuários**; o acesso atual pode durar até 1 hora.

## 5. Configurar o GitHub

Repositório: [Matheus-Smoking/Baby-Care](https://github.com/Matheus-Smoking/Baby-Care), branch `master`.

1. **Settings → Pages → Source: GitHub Actions**. Depois, em **Actions → CI**, abra a última execução e use **Re-run failed jobs**.
2. **Settings → Secrets and variables → Actions → Variables**, crie:

| Variável | Campo do Firebase |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

O build falha, dizendo qual variável, se alguma faltar ou estiver com formato errado.

São identificadores públicos que vão para o navegador, por isso são *variables* e não *secrets*. Quem protege os dados são as regras.

No GitHub Free, o Pages exige repositório público. O código fica visível; os registros do bebê ficam no Firestore. Endereço previsto: `https://matheus-smoking.github.io/Baby-Care/`.

## 6. Restringir a chave (na F3)

No [Google Cloud](https://console.cloud.google.com/apis/credentials), abra a chave do navegador:

1. Restrinja aos sites `https://matheus-smoking.github.io/*` e `https://SEU-PROJETO.firebaseapp.com/*`.
2. Mantenha somente as APIs do Firebase em uso.
3. Teste login e gravação logo depois. Se falhar, desfaça e revise.

## 7. App Check (na F3)

1. Crie uma chave **reCAPTCHA Enterprise** do tipo Web para `matheus-smoking.github.io`, sem caixa de seleção.
2. Registre-a em **Security → App Check**.
3. Acompanhe as métricas antes de exigir para Firestore.
4. Não inclua `localhost` na chave de produção. Confira a cota gratuita antes de ativar.

## 8. Ambiente local

| Ferramenta | Necessário | Situação em 23/12/2026 |
|---|---|---|
| Node.js | 22 ou superior | 26.14.0 instalado |
| Git | Sim | 2.55.0 instalado |
| Java JDK | 25 ou superior, para o emulador do Firestore | 25.0.5 instalado |
| Firebase CLI | Dependência do projeto | Não precisa instalar globalmente |
| GitHub CLI | Opcional | Não encontrado |

## 9. Conferência

- [x] Projeto Spark sem Analytics
- [x] Google ativado e domínio autorizado
- [ ] Firestore em `southamerica-east1`, em modo de produção
- [x] Pages usando GitHub Actions
- [x] Quatro variáveis cadastradas
- [x] JDK instalado
- [ ] Regras publicadas
- [ ] Acesso liberado para seu e-mail
- [ ] Alerta de uso acompanhado no console

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| `auth/unauthorized-domain` | Domínio ausente nos autorizados |
| `auth/popup-blocked` | Navegador bloqueou; permitir e tocar de novo |
| `permission-denied` | Regra não publicada, e-mail não liberado ou sem associação à família |
| Página em branco no Pages | Base diferente de `/Baby-Care/`, inclusive maiúsculas |
