# Arquitetura

Estado: **aprovada em 23/12/2026**. Implementado até a F0: `app/` e `ui/`. As demais camadas nascem com o primeiro uso.

## 1. Visão geral

```mermaid
flowchart LR
  U[Celular / desktop] --> P[SPA PWA<br/>GitHub Pages]
  P --> D[Domínio puro<br/>cálculos e previsões]
  P --> R[Repositórios]
  R --> C[(Cache local<br/>IndexedDB)]
  C <--> F[(Firestore<br/>Security Rules)]
  P --> A[Firebase Auth<br/>Google]
  G[GitHub Actions] -->|testes e build| P
```

Não há servidor próprio. A autorização real acontece nas Security Rules; a interface apenas reflete permissões.

## 2. Camadas e dependências

| Camada | Pode importar | Não pode |
|---|---|---|
| `domain/` | nada além de Zod e datas | React, Firebase, DOM, relógio global |
| `data/` | `domain`, Firebase | React |
| `features/` | `domain`, `data`, `ui` | outra feature, Firebase direto |
| `ui/` | nada do projeto | regra de negócio |
| `app/` | todas | regra de negócio |

A regra será verificada por lint. Funções de domínio recebem `now` e `timeZone` como parâmetros.

```text
src/
  app/        rotas, provedores, layout, limites de erro
  domain/     sleep/ growth/ milestones/ insights/ routine/ guides/ quick/ reminders/
              sound/ pregnancy/ time/ events/ family/ reports/ backup/
  data/       firebase/ repositories/ export/
  features/   auth/ child/ home/ sleep/ feeding/ diapers/ health/ growth/
              milestones/ history/ reports/ routine/ family/ settings/ sounds/ guides/
  ui/         design system: tokens, componentes, gráficos-base
tests/        rules/ e2e/ fixtures/
firebase/     firestore.rules, firestore.indexes.json
.github/workflows/
```

Testes unitários ficam ao lado do código. Uma feature que precise de outra compartilha via `domain` ou `ui`.

## 3. Modelo de dados

```text
access/{email}                      liberação manual (só console escreve)
users/{uid}                         aceite de privacidade, familyIds, activeFamilyId, activeChildId
families/{familyId}                 name, ownerId, members{uid: role}, names{uid: nome}, timeZone, joinedWith?, deletingAt?
  invites/{inviteId}                email, role, childId, invitedBy, invitedByName, createdAt
  children/{childId}                name, birthDate, dueDate?, sexForCurves?, sleepSettings?, careSettings?, routine?, sleepPlan?, deletingAt?
    events/{eventId}                registros (união por type)
    timers/{kind}                   cronômetro (ID fixo por tipo; `active` liga e desliga)
    milestones/{milestoneId}        title|null, achievedOn, note, photo; ID fixo nos marcos da Caderneta
    media/{mediaId}                 JPEG de até 80 KB: `avatar`, `e-{registro}` ou `m-{conquista}`, gravado no mesmo lote do dono
```

**Evento comum:** `type`, `startAt`, `endAt|null`, `timeZone`, `note?`, `createdBy`, `createdAt`, `updatedBy`, `updatedAt`, `schemaVersion`, `data`.

| `type` | `data` |
|---|---|
| `sleep` | `kind: nap\|night`, `kindSource: auto\|user`, `wakings{id: {startAt, endAt}}`, `place?`, `mood?` |
| `nursing` | `segments[{side, startAt, endAt}]` |
| `bottle` | `amountMl`, `milk: breast\|formula\|mixed\|other` |
| `solids` | `foods[{name, acceptance: liked\|unsure\|refused\|null}]`, `symptoms[]`, `photo` |
| `pumping` | `leftMl?`, `rightMl?`, `totalMl` |
| `diaper` | `pee`, `poop`, `color?`, `consistency?` |
| `measurement` | `weightG`, `heightMm`, `headMm`: inteiros ou `null`, ao menos um preenchido |
| `temperature` | `tenths` (décimos de °C), `site` |
| `medicine` | `name`, `dose`, `unit`, `nextAt\|null`, sempre informado pela pessoa |
| `potty` | `pee`, `poop` |
| `activity` | `name` |
| `tummyTime`, `contraction` | vazio; valem início e fim |

**Ajustes de sono:** `sleepSettings: {awake: {min, max}|null, adjust, naps|null, night: {start, end}|null}`, em minutos. Ausente ou `null` é tudo automático.

**Outros ajustes da criança**, compartilhados pela família e ausentes até alguém salvar:
- `careSettings: {hidden[], activities[]}`: atalhos escondidos e atividades criadas. Esconder não apaga registro.
- `routine: {wake, bed, naps[{start, minutes}]}`: plano do dia, em minutos. Não entra na previsão.
- `sleepPlan: {goal, startedOn, done[]}`: as respostas de saúde do questionário não são gravadas.

As regras validam só o ajuste que mudou: validar todos de uma vez passaria do limite de 1.000 expressões por pedido. Por isso a restauração do backup grava os ajustes em dois pedidos.

**Só no aparelho** (`app/device-store.ts`): lembretes, avisos já mostrados e descobertas dispensadas. São apagados ao sair da conta.

**Decisões**
- Instantes em UTC mais fuso IANA. `birthDate` é data civil (`AAAA-MM-DD`), nunca instante.
- `startAt` e `endAt` do evento são `Timestamp`; instantes dentro de `data` são milissegundos.
- Unidades canônicas inteiras (ml, g, mm). Conversão só na tela.
- A noite pertence à **data em que começou**. Totais por dia civil repartem minutos; contagem não duplica.
- Uma coleção `events` serve linha do tempo, filtros e exportação sem duplicar regras.
- Exclusão é definitiva, com "Desfazer" imediato que recria o mesmo ID.
- Não armazenamos sobrenome, documento, endereço ou localização. Nome pode ser apelido.

### Cronômetros sem duplicidade
`timers/sleep` tem ID fixo e guarda o `eventId` definitivo, em formato gerado pelo Firestore. Encerrar grava o evento com esse ID e **depois** desliga o cronômetro (`active: false`), em gravações separadas.

- **Por que separadas:** se outra pessoa já iniciou o próximo sono, o desligamento atrasado é recusado sem levar o registro junto.
- **Encerramento duplo:** os dois aparelhos escrevem o mesmo documento. A autoria é de quem iniciou.
- **Alteração atrasada:** toda gravação envia o `eventId`; se o cronômetro já é outro, as regras recusam.
- **Registro recusado** (por exemplo, relógio adiantado): o cronômetro volta a contar. Se o app for fechado antes da resposta do servidor, isso não acontece e o registro se perde.
- **Desfazer:** um lote apaga o registro e religa o cronômetro, tudo ou nada.
- **Dados ilegíveis:** a tela continua e oferece descartar só aquele cronômetro.
- **Dois inícios simultâneos:** vale o que chegar primeiro ao servidor; o outro aparelho recebe aviso.

### Leituras e cota
Estimativa própria, com 30 registros por dia: a tela inicial observa hoje e os dois dias anteriores (cerca de 90 documentos, com teto de 300). Com 60 aberturas por dia e 4 aparelhos na família, são perto de **7 mil leituras, ante 50 mil disponíveis**. A F4 lê 14 dias de todos os tipos, cerca de 420 documentos, **uma vez por dia e aparelho**; depois usa a cópia local (`source: 'cache'`), que já traz o que for editado ali. Um mês de histórico custa cerca de 900 leituras. Assinaturas ficam compartilhadas durante a sessão. Se o consumo real passar de 50% da cota, avaliar documento-resumo diário; não antecipar essa complexidade.

Consultas da F5, na mesma estimativa: um mês no histórico lê até cerca de 900 registros, em páginas de 300; o relatório de 30 dias lê cerca de 1.900, uma vez por dia e aparelho. Medidas, saúde, refeições e marcos são lidos só ao abrir a tela, por igualdade de tipo. Nenhuma consulta exige índice composto.

Nenhum índice composto é usado: filtrar o histórico por tipo exigiria criar um no console.

## 4. Autenticação com Firebase

1. `signInWithPopup` com `GoogleAuthProvider`, apenas escopos básicos (nome, e-mail, foto).
2. Persistência local; `onAuthStateChanged` restaura a sessão antes de decidir a rota.
3. Estados explícitos: `loading`, `signedOut`, `signedIn`, `notAllowed`, `error`.
4. Popup bloqueado ou fechado: mensagem clara e nova tentativa por toque.
5. Alternativa se o popup falhar no PWA de iPhone: Google Identity Services com `signInWithCredential`. **Validar em aparelho real na F1.**
6. Ao sair: confirmar se houver gravações pendentes, encerrar listeners, limpar cache local e recarregar.

`signInWithRedirect` não será usado: o domínio de autenticação difere de `github.io`, situação afetada pelo bloqueio de armazenamento de terceiros. Proxy reverso não é possível no Pages.

**Quem pode entrar.** Como o site é público, qualquer conta Google consegue autenticar. Criar família exige documento em `access/{email}`, cadastrado pelo dono no console; os demais entram por convite. Família, primeira criança e perfil só nascem no mesmo lote, uma família por conta. Assim terceiros não consomem a cota. A foto da conta Google não é guardada.

**Risco aceito:** regras não contam documentos, então um editor da família pode criar crianças sem limite. Só entram pessoas de confiança.

## 5. Autorização

| Ação | owner | caregiver | viewer | fora |
|---|---|---|---|---|
| Ler dados | ✓ | ✓ | ✓ | ✗ |
| Criar, editar e excluir registros | ✓ | ✓ | ✗ | ✗ |
| Editar perfil da criança | ✓ | ✓ | ✗ | ✗ |
| Convidar, remover, mudar papel, transferir | ✓ | ✗ | ✗ | ✗ |
| Mudar o próprio nome | ✓ | ✓ | ✓ | ✗ |
| Sair da família | ✗ | ✓ | ✓ | ✗ |
| Excluir criança ou família | ✓ | ✗ | ✗ | ✗ |

As regras negam tudo por padrão e validam: associação à família, tipos e limites, campos permitidos, `createdBy` e `type` imutáveis, `updatedBy == request.auth.uid` e `updatedAt == request.time`.

Exceções de autoria: quem encerra o cronômetro de outra pessoa mantém o autor original; quem desfaz uma exclusão passa a ser o autor.

As regras não percorrem listas nem mapas. O conteúdo de `segments` e `wakings` é conferido pelo aplicativo ao ler; um registro inválido é ignorado com aviso. Um editor da família também poderia gravar documentos grandes ou em excesso, risco aceito por serem pessoas de confiança.

**Convite:** ID aleatório de 128 bits, preso a um e-mail Google verificado e válido por 72 h pela hora do servidor. Entrar é um lote: inclui só o próprio `uid` com o papel do convite, cria o perfil e apaga o convite; `existsAfter` garante que ele não sirva duas vezes. Só o dono lista convites. Um novo convite para o mesmo e-mail substitui o anterior, e transferir a propriedade cancela os pendentes. O dono envia o link; o app não envia e-mail.

**Uma família por conta.** Sair ou ser removido encerra o acesso no servidor na hora. O perfil só pode ser apagado depois disso. A família sempre tem exatamente um dono; para sair, ele transfere antes. Transferir exige login recente.

### Exclusão
Sem servidor próprio, o aplicativo apaga em lotes de até 300 documentos.

1. O dono confirma digitando e entrando de novo no Google. As regras exigem login de até 10 minutos.
2. `deletingAt` marca a criança ou a família. Ninguém mais grava ali, e a marca não pode ser retirada.
3. Registros, cronômetros e fotos são apagados antes da criança; família e perfil, por último e juntos.
4. Se parar no meio, o app oferece continuar. Os outros membros podem sair enquanto isso.
5. Excluir a conta apaga também `access/{email}` e, no fim, o login no Firebase.

**O que sobra:** registros de quem sai ficam com a família, com o identificador da conta e sem o nome. Cópias em outros aparelhos só são apagadas quando eles se conectam e a pessoa confirma. Arquivos baixados não podem ser alcançados.

### Backup
JSON com crianças, foto e registros; o autor sai pelo nome, nunca pelo identificador. A restauração confere cada item, mostra prévia e acrescenta só IDs que faltam, então repetir não duplica. Quem restaura vira o autor, porque as regras não deixam gravar em nome de outra pessoa. O CSV é só para leitura e neutraliza fórmulas.

## 6. Motor de previsão de sono

Método próprio, determinístico e versionado. Constantes abaixo são **heurísticas iniciais nossas**, a calibrar, e não valores clínicos.

1. **Idade:** corrigida até 24 meses quando houver data prevista do parto. Antes dessa data, ou após 24 meses, só estima com valores da família.
2. **Menos de 8 semanas:** mostra só a faixa ampla da idade. Não indica horário exato.
3. **Base por idade:** faixa com origem citada (Cleveland Clinic até 15 meses, Napper de 15 a 24). O centro é interpolado entre idades.
4. **Histórico:** janelas dos últimos 14 dias, separadas em primeira, intermediárias e última. Sonos com menos de 15 min entre si são um só. Janela acima de 1,5 vez o máximo da idade é lacuna de registro e sai da conta.
5. **Estimativa pessoal:** mediana ponderada pela recência (meia-vida de 4 dias).
6. **Combinação:** `peso = n/(n+5)`, primeiro com todas as janelas e depois com as da mesma parte do dia.
7. **Ajustes:** soneca anterior abaixo de 45 min reduz a próxima janela em até 10%. O centro fica entre 85% do mínimo e 115% do máximo da idade.
8. **Resto do dia:** simula cada número de sonecas e escolhe o que chega mais perto da hora de dormir (ajuste da família, costume com 3 noites ou mais, ou 19:30), com custo de 30 min por soneca além do costume.
9. **Faixa:** desvio típico da criança (percentil 80) combinado com a largura da idade; mínimo de 15 min para cada lado.
10. **Escolhas da família** prevalecem. Tempo acordado definido desliga o histórico.
11. **Atraso:** passada a faixa, orienta observar os sinais em vez de mostrar outro horário.

**Qualidade.** O app refaz cada estimativa só com o que se sabia ao acordar e compara com a tabela da idade. Com 10 comparações ou mais, se o histórico não superar a tabela, vale a tabela. Medição em [PROJECT_STATUS](../PROJECT_STATUS.md). Previsões nunca são gravadas.

**Onde fica:** `domain/sleep/` com `history` (janelas), `prediction` (motor e comparação), `explain` (motivos em texto), `stats` (médias) e `settings`.

**Classificação soneca/noite (F2):** ao iniciar, sugere noite das 19h às 5h. Ao encerrar, é noite se mais da metade do sono caiu entre 19h e 7h e ele durou ao menos 2 h ou começou entre 22h e 6h. Heurística nossa, no fuso da família. Desde a F4, o período da noite é ajustável. O usuário pode corrigir, e a correção prevalece.

## 7. Frontend

- **Rotas com hash** (`/#/historico`): recarregar sempre funciona no Pages, sem truque de `404.html`. A URL menos bonita não importa em app privado.
- **PWA:** cache apenas da interface; nunca de respostas de Auth/Firestore. Atualização exibe "Nova versão disponível" e não recarrega durante preenchimento.
- **Offline:** `persistentLocalCache` com gerenciador de várias abas. Mostrar "salvo no aparelho" e "sincronizado" como estados distintos. Formulários não aguardam o servidor.
- **Aparelho compartilhado:** opção de não manter dados locais.
- **Orçamento:** JS inicial ≤ 220 KB gzip; gráficos, sons e guias sob demanda; LCP ≤ 2,5 s em 4G simulado.

### Avisos, voz e sons
- **Lembretes** existem só com o app aberto. Uma trava do navegador (`navigator.locks`) entrega cada aviso a uma única aba. O texto não cita remédio nem criança, porque aparece na tela bloqueada.
- **Texto rápido** é interpretado no aparelho, por regras. O resultado abre o formulário normal como rascunho: as mesmas conferências valem e nada é salvo sem confirmação. Remédio por texto é recusado de propósito.
- **Ditado** usa a API do navegador, que pode enviar o áudio ao fabricante. O aviso fica ao lado do botão.
- **Sons** são calculados no aparelho e repetidos com as pontas misturadas, sem arquivo de áudio. O temporizador é agendado no próprio áudio.
- **Impressão** usa a página e o CSS do navegador: nenhum dado passa por serviço de PDF.

## 8. Segurança

- A configuração web do Firebase é pública por natureza. A proteção vem das regras, restrição da chave e App Check. Contas de serviço nunca entram no repositório.
- App Check é opcional: liga quando `VITE_RECAPTCHA_SITE_KEY` existe. O código ainda não foi exercitado com chave real.
- CSP por `<meta>`, sem scripts embutidos. O Pages não permite cabeçalhos próprios, logo `frame-ancestors` não é aplicável: **risco residual de clickjacking**.
- `usuario.github.io` é uma origem única para todos os projetos dessa conta. Outro site publicado ali poderia ler o armazenamento local. Usar conta dedicada ou domínio próprio se houver projetos não confiáveis.
- Fontes hospedadas no projeto; sem analytics ou anúncios.
- Repositório público: nenhum nome, foto, data ou exportação real em código, testes, issues ou documentos.

## 9. Decisões registradas

| ID | Decisão | Alternativa recusada | Motivo |
|---|---|---|---|
| ADR-01 | Firebase Spark | Supabase | Pedido do usuário, offline nativo, sem pausa semanal |
| ADR-02 | Popup | Redirect | Domínio externo e bloqueio de terceiros |
| ADR-03 | Rotas com hash | `404.html` | Robustez |
| ADR-04 | Coleção única de eventos | Uma por categoria | Linha do tempo e exportação simples |
| ADR-05 | Família como fronteira de acesso | Dados sob `users/{uid}` | Evita migração ao compartilhar |
| ADR-06 | Cronômetro com ID fixo, desligado em vez de apagado | Evento aberto | Idempotência offline |
| ADR-07 | Domínio determinístico | IA generativa | Testável, explicável, privado |
| ADR-08 | Imagens pequenas no Firestore | Cloud Storage | Storage fora do Spark |
| ADR-09 | Sem push em segundo plano no início | Servidor externo | Exige segredo e novo serviço |
| ADR-10 | Convite dentro da família e uma família por conta | Coleção `invites` na raiz | Regras mais simples; ninguém de fora lista |

## 10. Revisão crítica

| # | Problema | Impacto | Resposta |
|---|---|---|---|
| 1 | Popup pode falhar em PWA no iPhone | Alto | Prova em aparelho real antes dos módulos; alternativa definida |
| 2 | Lembrete não toca com app fechado | Alto | Informar com clareza; decidir push depois |
| 3 | Falha em regra expõe dados | Crítico | Testes negativos obrigatórios no CI |
| 4 | Previsão com pouco dado ou registro ausente | Alto | Faixa, confiança, detecção de lacuna, base por idade |
| 5 | Conflito offline na mesma edição | Médio | Atualizar só campos alterados; última gravação vence; mostrar autoria |
| 6 | Região do Firestore é definitiva | Médio | Confirmar `southamerica-east1` antes de criar |
| 7 | Sem backup gerenciado garantido | Alto | Exportação e restauração em P1; aviso de backup antigo |
| 8 | Exclusão de conta sem servidor pode parar no meio | Médio | Processo retomável, em lotes, apaga Auth por último |
| 9 | Versões muito recentes | Médio | Validar compatibilidade na F0 e fixar no lockfile |
| 10 | Emulador exige Java 25 ou superior | Baixo | Instalar localmente; CI prepara sozinho |
| 11 | Mudança de fuso e horário de verão | Alto | Testes com fusos com e sem horário de verão |
| 12 | Regras contam leituras extras | Baixo | Uma consulta de família por operação; monitorar |
