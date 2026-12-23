# Plano de implementação

Estado: **aprovado em 23/12/2026**, com D1 a D4 conforme recomendado. Progresso em [PROJECT_STATUS](../PROJECT_STATUS.md). Base: [pesquisa](../research/product-analysis.md) e [arquitetura](../architecture/architecture.md).

## 1. Prioridades

| Nível | Significado | Itens |
|---|---|---|
| **P0** | Infraestrutura e essencial | INF-1 a INF-4, AUTH-1, AUTH-2, CHILD-1, EVT-1, SLP-1, FEED-1, FEED-2, DIA-1, HOME-1 |
| **P1** | Principais | SLP-2 a SLP-5, HIST-1, REP-1, GROW-1, MILE-1, FAM-1, PRIV-1, FEED-3, HLT-1, SEC-1 |
| **P2** | Avançado | INS-1, ROU-1, PLAN-1, FEED-4, ACT-1, REP-2, NOTIF-1, QUICK-1, SND-1, GUIDE-1 |
| **P3** | Refinamento | CONT-1, PUSH-1, PWA-2, VOICE-1, IMP-1 |

## 2. Fases de entrega

Cada fase termina publicada, testada e utilizável.

| Fase | Entrega | Itens | Critério de saída |
|---|---|---|---|
| **F0 Fundação** | Projeto, CI, Pages, design system base | INF-1, INF-2, INF-4 | Página técnica publicada; CI verde; versões compatíveis |
| **F1 Acesso** | Login Firebase, regras e perfil | INF-3, AUTH-1, AUTH-2, CHILD-1 | Login em Android e iPhone reais; isolamento testado |
| **F2 Uso diário** | Registro essencial | EVT-1, SLP-1, FEED-1, FEED-2, DIA-1, HOME-1 | Um dia inteiro registrado, inclusive offline |
| **F3 Família e dados** | Uso seguro por mais de um cuidador | FAM-1, PRIV-1, SEC-1 | Dois aparelhos sincronizados; backup restaurado |
| **F4 Sono inteligente** | Janelas e previsão | SLP-2 a SLP-5 | Previsão melhor que a tabela no backtest, ou tabela em uso |
| **F5 Acompanhamento** | Histórico, relatórios, crescimento, saúde | HIST-1, REP-1, GROW-1, MILE-1, FEED-3, HLT-1 | Números iguais em todas as visões |
| **F6 Avançado** | Recursos premium restantes | Itens P2 | Critérios por item |
| **F7 Refinamento** | P3 aprovados e auditoria final | Itens P3 | Auditoria de produção concluída |

Família e exportação vêm antes da previsão de propósito: o risco de perder dados pesa mais que recursos avançados.

```mermaid
flowchart LR
  F0 --> F1 --> F2 --> F3 --> F4 --> F6
  F2 --> F5 --> F6 --> F7
```

## 3. Critérios comuns

Valem para todo item e não são repetidos adiante:

- Funciona de ponta a ponta, com carregando, vazio, erro e offline.
- Criar, editar e excluir respeitam papéis; regras têm teste positivo e negativo.
- 360 px sem rolagem horizontal, teclado, contraste AA e tema noite.
- Aparece em linha do tempo, filtros e exportação, quando for registro.
- Console limpo, testes executados e status atualizado.

Siglas: **ARQ** arquiteto, **PM** produto, **UX** designer, **FE** frontend, **DB** banco, **SEG** segurança, **QA** testes, **PERF** performance, **OPS** deploy, **SONO** domínio.

---

## 4. Infraestrutura e acesso (P0)

### INF-1 Fundação do projeto
- **Objetivo:** base única para todos os módulos.
- **Descrição:** Vite, React, TypeScript estrito, Tailwind, rotas com hash, lint de camadas, limites de erro.
- **Regras:** versões fixas no lockfile; `domain` sem dependência de interface.
- **Dados:** nenhum. **Componentes:** `app/`, configuração.
- **Dependências:** aprovação do plano. **Agentes:** ARQ, FE.
- **Testes:** build, import proibido falha no lint.
- **Aceite:** `npm ci && npm run check && npm run build` passa em instalação limpa.

### INF-2 CI e GitHub Pages
- **Objetivo:** publicar automaticamente e com segurança.
- **Descrição:** workflow de verificação e deploy em `/Baby-Care/`.
- **Regras:** PR não publica; falha bloqueia; variável ausente interrompe o build.
- **Dados:** variáveis públicas do Firebase. **Componentes:** workflows.
- **Dependências:** INF-1. **Agentes:** OPS, SEG.
- **Testes:** recarregar rota interna; assets sem 404.
- **Aceite:** push na `master` atualiza o site.

### INF-3 Firebase e repositórios
- **Objetivo:** persistência segura e offline.
- **Descrição:** SDK, cache multiaba, emuladores, regras com negação padrão, repositórios.
- **Regras:** só `data/` usa Firebase; produção nunca é usada em teste.
- **Dados:** modelo da arquitetura. **Componentes:** `data/firebase`, `SyncStatus`.
- **Dependências:** INF-1, projeto Firebase criado. **Agentes:** DB, SEG.
- **Testes:** regras, reconexão, várias abas.
- **Aceite:** gravação offline sincroniza uma única vez.

### INF-4 Design system base
- **Objetivo:** identidade própria e consistente.
- **Descrição:** tokens, três temas, tipografia, componentes da skill `design-system`.
- **Regras:** sem cor literal em feature; originalidade visual.
- **Dados:** preferência de tema. **Componentes:** `ui/`.
- **Dependências:** INF-1. **Agentes:** UX, FE.
- **Testes:** acessibilidade, foco, movimento reduzido.
- **Aceite:** telas-modelo aprovadas em 360 e 1280 px.

### AUTH-1 Login com Google via Firebase
- **Objetivo:** entrar com segurança e manter a sessão entre visitas e aparelhos.
- **Descrição:** tela de entrada, popup Google, restauração, saída, rotas protegidas.
- **Regras:** escopos básicos; sem piscar conteúdo privado; sair avisa sobre pendências e limpa cache; destino original é retomado após entrar.
- **Dados:** `uid`, nome, e-mail, foto da conta. **Componentes:** `features/auth`, `AuthProvider`, `ProtectedRoute`.
- **Dependências:** INF-3, provedor Google ativo, domínio autorizado. **Agentes:** DB, FE, SEG.
- **Testes:** entrar, sair, sessão restaurada, popup bloqueado ou fechado, sem rede, sessão revogada.
- **Aceite:** funciona no site publicado em Chrome Android, Safari iPhone e desktop; PWA do iPhone validado ou com alternativa implementada.

### AUTH-2 Liberação de acesso
- **Objetivo:** impedir que estranhos usem a cota.
- **Descrição:** e-mail precisa estar em `access` para criar família; demais entram por convite.
- **Regras:** e-mail verificado; coleção sem escrita pelo app; tela explica acesso negado.
- **Dados:** `access/{email}`. **Componentes:** tela "acesso não liberado".
- **Dependências:** AUTH-1, decisão D2. **Agentes:** SEG, DB.
- **Testes:** conta não liberada não lê nem cria.
- **Aceite:** tentativa direta à API é recusada.

### CHILD-1 Família e perfil da criança
- **Objetivo:** dar contexto de idade e isolar dados.
- **Descrição:** primeiro acesso, criação de família, uma ou mais crianças, avatar.
- **Regras:** nascimento não futuro; prematuridade opcional; sexo só para curvas, opcional; avatar comprimido.
- **Dados:** nome ou apelido, nascimento, data prevista, sexo, fuso. **Componentes:** `onboarding`, seletor de criança.
- **Dependências:** AUTH-2. **Agentes:** PM, FE, DB.
- **Testes:** idade em virada de mês e 29/02, idade corrigida, troca de criança sem misturar dados.
- **Aceite:** perfil criado aparece em outro aparelho.

## 5. Uso diário (P0)

### EVT-1 Núcleo de registros
- **Objetivo:** uma só base para todas as categorias.
- **Descrição:** esquemas, criar, editar, excluir, desfazer, cronômetros persistentes.
- **Regras:** fim > início; futuro bloqueado com tolerância de 5 min; autoria preservada; cronômetro idempotente.
- **Dados:** `events`, `timers`. **Componentes:** `Sheet`, `DateTimeField`, `TimelineItem`, `Toast`.
- **Dependências:** CHILD-1. **Agentes:** ARQ, DB, SONO.
- **Testes:** propriedades de tempo, encerramento duplo, desfazer, documento inválido.
- **Aceite:** recarregar ou bloquear a tela não perde o cronômetro.

### SLP-1 Registro de sono
- **Objetivo:** registrar sono em um toque.
- **Descrição:** iniciar, encerrar, lançar manualmente, editar, despertares noturnos, modo noite.
- **Regras:** soneca/noite automática e corrigível; sobreposição é avisada; despertar não encerra a noite; modo noite abre com "dormir à noite" e fecha com "acordou"; sono muito longo pede conferência.
- **Dados:** evento `sleep`. **Componentes:** `Timer`, `DayRing`, formulário.
- **Dependências:** EVT-1. **Agentes:** SONO, FE, UX.
- **Testes:** meia-noite, fuso, dois cuidadores, despertar aberto ao encerrar.
- **Aceite:** início em até 1 toque na tela inicial; duração líquida correta.

### FEED-1 Amamentação
- **Objetivo:** controlar lado e duração.
- **Descrição:** cronômetro por seio, alternar, pausar, lançamento manual, sugestão do próximo lado.
- **Regras:** total é a soma dos trechos; pausas não contam; trechos **editáveis depois**; sugestão é o lado oposto ao último usado.
- **Dados:** evento `nursing`. **Componentes:** `Timer` duplo.
- **Dependências:** EVT-1. **Agentes:** FE, SONO.
- **Testes:** alternâncias, pausa, edição, recarga.
- **Aceite:** soma dos lados igual ao total em todas as visões.

### FEED-2 Mamadeira
- **Objetivo:** registrar volume rapidamente.
- **Descrição:** ml, tipo de leite, observação, repetir último.
- **Regras:** 1 a 500 ml, com conferência acima do habitual; última quantidade é sugestão visível.
- **Dados:** evento `bottle`. **Componentes:** `Stepper`, seletor.
- **Dependências:** EVT-1. **Agentes:** FE, DB.
- **Testes:** limites, total diário, repetição.
- **Aceite:** repetir a última em 2 toques.

### DIA-1 Fraldas
- **Objetivo:** acompanhar xixi e cocô.
- **Descrição:** xixi, cocô ou ambos; cor, consistência e nota opcionais; totais.
- **Regras:** ao menos um tipo; "ambos" é uma troca que soma nos dois totais; sem interpretação clínica da cor.
- **Dados:** evento `diaper`. **Componentes:** atalhos, seletor.
- **Dependências:** EVT-1. **Agentes:** FE.
- **Testes:** contagem de ambos, edição de tipo.
- **Aceite:** registro em 2 toques.

### HOME-1 Tela inicial
- **Objetivo:** responder "como está agora e o que vem depois?".
- **Descrição:** criança e idade, dormindo ou acordado há quanto tempo, últimos registros, resumo do dia, atalhos. Na F2 mostra a faixa por idade; na F4, a previsão.
- **Regras:** tudo derivado de registros; "próxima alimentação" é estimativa pelo intervalo mediano recente, com ao menos 5 intervalos; sem dados, explica o que falta.
- **Dados:** eventos recentes. **Componentes:** `DayRing`, `StatTile`, atalhos, `SyncStatus`.
- **Dependências:** SLP-1, FEED-1, FEED-2, DIA-1. **Agentes:** UX, FE, PERF.
- **Testes:** sem dados, em andamento, virada do dia, troca de criança.
- **Aceite:** atualiza após registro local em até 200 ms; até 200 leituras por abertura.

## 6. Família, privacidade e segurança (P1)

### FAM-1 Compartilhamento
- **Objetivo:** cuidar em conjunto sem dividir senha.
- **Descrição:** convite por link, papéis, remover, sair, transferir propriedade, autoria visível.
- **Regras:** seção 5 da arquitetura; família sempre tem um dono; ex-membro perde acesso imediatamente no servidor.
- **Dados:** `families.members`, `invites`. **Componentes:** `features/family`.
- **Dependências:** AUTH-2. **Agentes:** SEG, DB, FE.
- **Testes:** expirado, reutilizado, e-mail errado, escalada, corrida entre dois usos.
- **Aceite:** registro em um aparelho aparece no outro em poucos segundos, online.

### PRIV-1 Privacidade, backup e exclusão
- **Objetivo:** dar controle real sobre os dados.
- **Descrição:** aviso e aceite, exportar CSV e JSON, restaurar JSON, apagar criança, família e conta.
- **Regras:** excluir exige digitar confirmação e login recente; dono com outros membros transfere ou exclui; processo retomável; CSV neutraliza fórmulas; restauração mostra prévia e não duplica IDs.
- **Dados:** todos. **Componentes:** `settings/privacy`.
- **Dependências:** EVT-1, FAM-1. **Agentes:** DB, SEG, QA.
- **Testes:** ida e volta do JSON, interrupção da exclusão, permissão.
- **Aceite:** após excluir, não resta documento da conta; limites do cache em outros aparelhos informados.

### SEC-1 Endurecimento
- **Objetivo:** reduzir abuso e exposição.
- **Descrição:** App Check, chave restrita, CSP, dependências auditadas.
- **Regras:** ativar App Check em observação antes de exigir; localhost fora da chave de produção.
- **Dados:** nenhum novo. **Componentes:** inicialização.
- **Dependências:** F2 publicada. **Agentes:** SEG, OPS.
- **Testes:** login com CSP, origem não autorizada.
- **Aceite:** sem achado crítico ou alto.

## 7. Sono inteligente (P1)

### SLP-2 Estatísticas de sono
- **Objetivo:** mostrar padrões corretos.
- **Descrição:** total, médias, sonecas, maior trecho, despertares, tempo acordado.
- **Regras:** hoje parcial fora das médias; dia sem registro é ausência, não zero; noite por data de início.
- **Dados:** eventos `sleep`. **Componentes:** `domain/sleep`, `StatTile`.
- **Dependências:** SLP-1. **Agentes:** SONO, QA.
- **Testes:** soma dos dias igual ao total; dias ausentes.
- **Aceite:** mesmo valor em todas as telas.

### SLP-3 Janelas de sono configuráveis
- **Objetivo:** adaptar referência à idade e à criança.
- **Descrição:** faixas por idade, número de sonecas, ajuste ou valores exatos, período noturno.
- **Regras:** fonte visível; configuração manual prevalece e pode ser desfeita; idade corrigida.
- **Dados:** `sleepSettings`. **Componentes:** configurações de sono.
- **Dependências:** SLP-2. **Agentes:** SONO, UX.
- **Testes:** bordas de idade, faixa inválida.
- **Aceite:** mudança reflete na hora e é explicada.

### SLP-4 Previsão de sonecas e noite
- **Objetivo:** estimar quando o sono tende a ser mais fácil.
- **Descrição:** motor da seção 6 da arquitetura, cenários por número de sonecas, resto do dia, recálculo.
- **Regras:** faixa e confiança sempre visíveis; abaixo de 8 semanas só faixa ampla; atraso muda para "observe os sinais".
- **Dados:** 14 dias de sono e configurações. **Componentes:** `domain/sleep/prediction`, cartão, detalhe "por que este horário?".
- **Dependências:** SLP-3. **Agentes:** SONO, UX, QA.
- **Testes:** sem dados, lacuna, soneca curta, edição retroativa, determinismo, sem futuro.
- **Aceite:** explicação corresponde ao cálculo; erro medido contra a tabela e registrado.

### SLP-5 Previsto x real
- **Objetivo:** mostrar se a previsão ajuda.
- **Descrição:** comparação entre janela observada e estimada.
- **Regras:** recalcula só com dados anteriores a cada sono; não rotula como erro dos pais.
- **Dados:** histórico. **Componentes:** gráfico de faixa.
- **Dependências:** SLP-4. **Agentes:** SONO, FE.
- **Testes:** reconstrução temporal.
- **Aceite:** amostra e erro médio exibidos.

## 8. Acompanhamento (P1)

### HIST-1 Histórico e calendário
- **Objetivo:** encontrar e corrigir qualquer registro.
- **Descrição:** dia, semana, mês, filtros por tipo e período, lista e linha do tempo.
- **Regras:** noite nunca aparece partida sem indicar continuidade; filtros ficam na URL, sem dados pessoais.
- **Dados:** `events`. **Componentes:** `features/history`.
- **Dependências:** EVT-1. **Agentes:** FE, PERF.
- **Testes:** paginação, bordas de período, filtros combinados.
- **Aceite:** encontra registro de 6 meses atrás em até 4 interações.

### REP-1 Relatórios
- **Objetivo:** entender evolução por categoria.
- **Descrição:** gráficos de sono, alimentação e fraldas; resumo diário; comparar períodos.
- **Regras:** períodos de mesma duração; cobertura de dados informada; tabela alternativa ao gráfico.
- **Dados:** agregados calculados. **Componentes:** `ChartFrame`, `BarChart` próprio (Recharts dispensado: três gráficos de barras não justificam a dependência).
- **Dependências:** SLP-2, HIST-1. **Agentes:** FE, SONO, PERF.
- **Testes:** igualdade com estatísticas, períodos incompletos.
- **Aceite:** 30 dias abrem em até 2 s com cache.

### GROW-1 Crescimento
- **Objetivo:** acompanhar medidas com referência oficial.
- **Descrição:** peso, comprimento/altura, perímetro cefálico, curvas e percentil.
- **Regras:** OMS por idade e sexo, com fonte e versão; sem sexo, mostra só medidas; idade corrigida quando aplicável; valor improvável pede conferência; sem diagnóstico.
- **Dados:** `measurement`, tabelas LMS. **Componentes:** `domain/growth`, gráfico.
- **Dependências:** CHILD-1. Tabela de 0 a 24 meses; depois disso, só as medidas. **Agentes:** SONO, FE, QA.
- **Testes:** exemplo do CDC (z ≈ 0,207, tabela americana, só para a fórmula), percentis impressos nas tabelas da OMS, bordas e interpolação.
- **Aceite:** resultados conferem com as tabelas oficiais.

### MILE-1 Marcos
- **Objetivo:** guardar conquistas e apoiar a conversa com o pediatra.
- **Descrição:** lista por idade, conquista com data, nota e foto; marcos próprios.
- **Regras:** texto rastreável à fonte; sem pontuação nem "atraso".
- **Dados:** `milestones`, `media`. **Componentes:** `features/milestones`.
- **Dependências:** CHILD-1. Lista até 42 meses, da Caderneta. **Agentes:** SONO, FE.
- **Testes:** idade corrigida, desfazer, limite de foto.
- **Aceite:** toda referência exibe fonte.

### FEED-3 Alimentação complementar
- **Objetivo:** acompanhar alimentos e reações.
- **Descrição:** alimentos, tentativas, aceitação, sintomas, foto, relatório de alérgenos.
- **Regras:** conta exposições pelos registros; sintoma não vira diagnóstico; sinal grave orienta buscar atendimento; aviso para menores de 6 meses conversarem com o pediatra, com fonte.
- **Dados:** `solids`. **Componentes:** busca com recentes.
- **Dependências:** EVT-1. **Agentes:** FE, SONO.
- **Testes:** nomes equivalentes, contagem, edição.
- **Aceite:** histórico por alimento correto.

### HLT-1 Temperatura e remédios
- **Objetivo:** registrar cuidados com precisão.
- **Descrição:** temperatura e local; remédio, dose, unidade e próximo horário informado.
- **Regras:** app **não calcula nem sugere dose**; confirma antes de repetir; alerta possível dose duplicada entre cuidadores.
- **Dados:** `temperature`, `medicine`. **Componentes:** `features/health`.
- **Dependências:** EVT-1. **Agentes:** FE, SEG, SONO.
- **Testes:** duplicidade, unidade, limites.
- **Aceite:** última dose e autor visíveis antes de salvar.

## 9. Recursos avançados (P2)

### INS-1 Insights
- **Objetivo:** apontar padrões úteis.
- **Descrição:** mudança de rotina, duração das sonecas, transição de sonecas, comparação e resumo.
- **Regras:** mostra evidência e amostra; mínimo de dias por regra; pode ser dispensado; correlação não vira causa.
- **Dados:** histórico agregado. **Componentes:** `domain/insights`, cartões.
- **Dependências:** REP-1, SLP-4. **Agentes:** SONO, PM.
- **Testes:** cada regra com casos verdadeiro, falso e insuficiente.
- **Aceite:** toda mensagem leva aos registros usados.

### ROU-1 Planejador de rotina
- **Objetivo:** visualizar um dia possível.
- **Descrição:** hora de acordar, sonecas e hora de dormir geram plano editável.
- **Regras:** plano distinto da previsão; avisa quando as metas não cabem no dia.
- **Dados:** `routine`, no perfil da criança. **Componentes:** `features/routine`.
- **Dependências:** SLP-3. **Agentes:** SONO, UX.
- **Testes:** combinações impossíveis, meia-noite.
- **Aceite:** ajuste recalcula sem sobrepor blocos.

### PLAN-1 Plano de sono guiado
- **Objetivo:** organizar mudanças graduais.
- **Descrição:** questionário, objetivo, passos e revisões.
- **Regras:** regras documentadas; não promete resultado nem simula especialista; inclui sono seguro com fonte oficial; interrompe e orienta pediatra diante de sinais relevantes.
- **Dados:** respostas mínimas. **Componentes:** fluxo guiado.
- **Dependências:** INS-1, ROU-1. **Agentes:** PM, SONO, UX.
- **Testes:** todos os caminhos do questionário.
- **Aceite:** cada recomendação mostra motivo e fonte.

### FEED-4 Ordenha
- **Objetivo:** acompanhar volume extraído.
- **Descrição:** cronômetro, lado e volume.
- **Regras:** total coerente com lados; não soma como ingestão do bebê.
- **Dados:** `pumping`. **Componentes:** `Timer`, `Stepper`.
- **Dependências:** EVT-1. **Agentes:** FE.
- **Testes:** soma e separação de ingestão.
- **Aceite:** relatório próprio.

### ACT-1 Atividades, bruços e penico
- **Objetivo:** completar a rotina.
- **Descrição:** banho, passeio, leitura, bruços com cronômetro, penico.
- **Regras:** categorias personalizadas por família; itens podem ser ocultados.
- **Dados:** `activity`, `tummyTime`, `potty`. **Componentes:** grade configurável.
- **Dependências:** EVT-1. **Agentes:** FE, UX.
- **Testes:** ocultar não apaga histórico.
- **Aceite:** atalhos configuráveis.

### REP-2 Relatório para consulta
- **Objetivo:** levar um resumo ao pediatra.
- **Descrição:** período e seções em página para impressão ou PDF do navegador.
- **Regras:** usuário escolhe o conteúdo; gerado localmente.
- **Dados:** relatórios existentes. **Componentes:** visão de impressão.
- **Dependências:** REP-1, GROW-1. **Agentes:** FE, UX.
- **Testes:** paginação A4.
- **Aceite:** valores iguais aos do app.

### NOTIF-1 Lembretes
- **Objetivo:** avisar antes de sono, mamada ou remédio.
- **Descrição:** aviso com o app aberto, silêncio programado e arquivo de calendário para horários fixos.
- **Regras:** permissão só após ação; limitação em segundo plano descrita na tela; recalcula ao mudar previsão.
- **Dados:** preferências por aparelho. **Componentes:** configurações de aviso.
- **Dependências:** SLP-4. **Agentes:** FE, UX.
- **Testes:** negada, aba duplicada, horário silencioso.
- **Aceite:** sem aviso repetido nem promessa falsa.

### QUICK-1 Registro por texto
- **Objetivo:** registrar escrevendo naturalmente.
- **Descrição:** "mamou 120 ml às 14h" vira rascunho.
- **Regras:** interpretador local; sempre mostra prévia; ambiguidade não é adivinhada.
- **Dados:** eventos. **Componentes:** campo rápido, interpretador.
- **Dependências:** F2. **Agentes:** SONO, FE.
- **Testes:** tabela de frases, horários ambíguos, texto desconhecido.
- **Aceite:** nada é salvo sem confirmação.

### SND-1 Sons
- **Objetivo:** ajudar no ambiente de sono.
- **Descrição:** ruídos branco, rosa e marrom, chuva e batimento gerados no aparelho, com temporizador.
- **Regras:** volume inicial baixo; orientação de volume e distância com fonte; sem assets de terceiros.
- **Dados:** preferência local. **Componentes:** reprodutor.
- **Dependências:** INF-4. **Agentes:** FE, PERF.
- **Testes:** repetição sem estalo, temporizador, tela bloqueada em aparelho real.
- **Aceite:** comportamento por plataforma documentado.

### GUIDE-1 Guias curtos
- **Objetivo:** oferecer informação confiável.
- **Descrição:** sinais de sono, despertares, transições, sono seguro.
- **Regras:** textos originais, fonte e data de revisão.
- **Dados:** conteúdo estático. **Componentes:** leitor.
- **Dependências:** INF-4. **Agentes:** PM, SONO.
- **Testes:** links e disponibilidade offline.
- **Aceite:** nenhuma afirmação de saúde sem fonte.

## 10. Refinamentos (P3)

### CONT-1 Contrações
- **Objetivo:** apoiar uma gestação futura. **Descrição:** duração e intervalo.
- **Regras:** não informa quando ir à maternidade; orienta seguir a equipe de saúde.
- **Dados:** `contraction`. **Componentes:** `Timer`. **Dependências:** EVT-1. **Agentes:** FE.
- **Testes:** intervalos entre inícios. **Aceite:** histórico correto.

### PUSH-1 Push em segundo plano
- **Objetivo:** avisar com o app fechado. **Descrição:** serviço externo gratuito agenda e envia push.
- **Regras:** exige decisão D3; segredo só no serviço; mensagem sem dado sensível.
- **Dados:** assinaturas e horários. **Componentes:** worker externo. **Dependências:** NOTIF-1. **Agentes:** ARQ, SEG, OPS.
- **Testes:** token revogado, atraso, duplicidade. **Aceite:** entrega medida em Android e iPhone.

### PWA-2 Atalhos e instalação
- **Objetivo:** aproximar da experiência nativa. **Descrição:** atalhos do ícone e convite para instalar.
- **Regras:** atalho abre ação, não grava sozinho. **Dados:** nenhum. **Componentes:** manifesto.
- **Dependências:** F2. **Agentes:** FE, OPS. **Testes:** Android e iPhone. **Aceite:** degradação correta onde não houver suporte.

### VOICE-1 Ditado
- **Objetivo:** registrar sem digitar. **Descrição:** ditado do teclado; API do navegador se aprovada.
- **Regras:** informar que o navegador pode enviar áudio ao fornecedor. **Dados:** texto, sem guardar áudio. **Componentes:** QUICK-1.
- **Dependências:** QUICK-1. **Agentes:** FE, SEG. **Testes:** permissão negada. **Aceite:** mesma confirmação do texto.

### IMP-1 Importar de outros apps
- **Objetivo:** aproveitar histórico. **Descrição:** importador de CSV do Huckleberry.
- **Regras:** só inicia com arquivo real; prévia e detecção de repetidos. **Dados:** eventos. **Componentes:** PRIV-1.
- **Dependências:** PRIV-1. **Agentes:** DB, QA. **Testes:** arquivo inválido, reimportação. **Aceite:** contagens conferem.

## 11. Decisões aprovadas

| ID | Decisão | Aprovado |
|---|---|---|
| D1 | Região do Firestore, **irreversível** | `southamerica-east1` (São Paulo) |
| D2 | Restringir quem cria família | Sim, por lista de e-mails |
| D3 | Lembrete com o app fechado | Começar sem; reavaliar após a F4 |
| D4 | Fora do escopo: chat de IA e registro por foto | Aceitar alternativas determinísticas |

## 12. Riscos do plano

| Risco | Sinal | Resposta |
|---|---|---|
| Login falha no iPhone instalado | Teste da F1 | Google Identity Services antes de seguir |
| Escopo amplo demora a gerar valor | F2 sem uso real | F2 já é utilizável; ordenar o resto pelo uso |
| Previsão não supera a tabela | Backtest | Manter tabela e exibir baixa confiança |
| Licença ou marcos não confirmados | Revisão da F5 | Mostrar só medidas e marcos próprios |
| Cota excedida | Uso acima de 50% | Rever assinaturas e criar resumo diário |
| Bibliotecas recém-lançadas incompatíveis | Falha na F0 | Fixar versão anterior estável |
