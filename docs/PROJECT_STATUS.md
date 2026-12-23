# Status do projeto

Atualizado em 23/12/2026.

**Situação:** F2 (registros de sono, alimentação e fraldas) publicada. **As regras do banco mudaram:** até serem republicadas no console, o Início mostra erro ao carregar os registros. Site: https://matheus-smoking.github.io/Baby-Care/

## Fases de entrega

| Fase | Estado |
|---|---|
| Planejamento | Concluído e aprovado, com D1 a D4 |
| **F0 Fundação** | Concluída e publicada |
| **F1 Acesso** | Concluída e em uso com conta real; falta validar em Android e iPhone |
| **F2 Uso diário** | Código concluído; falta republicar as regras e usar em celulares reais |
| F3 a F7 | Pendentes; a F3 (família e convites) aguarda aprovação |

## Funcionalidades

| Item | Estado |
|---|---|
| INF-1 Fundação | Concluído |
| INF-2 CI e GitHub Pages | Concluído |
| INF-4 Design system base | Concluído, exceto `ChartFrame` (F5), que depende de dados |
| INF-3 Firebase e repositórios | Concluído; regras da F2 aguardam publicação no console |
| AUTH-1 Login com Google | Concluído e usado com conta real no computador; falta celular |
| AUTH-2 Liberação de acesso | Concluído |
| CHILD-1 Família e perfil da criança | Concluído |
| EVT-1 Núcleo de registros | Concluído |
| SLP-1 Sono | Concluído |
| FEED-1 Amamentação | Concluído |
| FEED-2 Mamadeira | Concluído |
| DIA-1 Fraldas | Concluído |
| HOME-1 Tela inicial | Concluído; resposta em até 200 ms não foi medida |
| Demais itens do [plano](implementation/implementation-plan.md) | Pendentes |

Os horários e quantidades em `/#/componentes` são exemplos identificados na própria tela, que não aparece na navegação.

## Testes executados

Em 23/12/2026, Windows, Node 26, só Chromium:

| Comando | Resultado |
|---|---|
| `npm run check` | Aprovado; 126 testes de unidade e componente |
| `npm run build` | Aprovado; 136 KB gzip de JS inicial (limite 220). O Firestore, 166 KB, só carrega após o login |
| `npm run test:rules` | 84 aprovados, a maioria tentativas proibidas |
| `npm run test:e2e` | 64 aprovados no CI (`12b5b19`), em celular e desktop. No Windows de desenvolvimento, falta memória para a suíte |

Cobertos na F1: conta não liberada, sessão após recarregar, dois aparelhos em sincronia, edição offline e envio posterior, saída com limpeza local, saída em outra aba, aparelho compartilhado, foto e segunda criança. Na F2: cronômetros após recarregar, despertar, troca de lado, repetição da mamadeira, edição, exclusão e desfazer, dia offline com recarga, encerramento em dois aparelhos, cronômetro inválido e separação entre crianças. **Não testado:** Safari, Firefox, aparelhos reais e instalação do PWA. LCP e INP não foram medidos.

A revisão de segurança da F2 não achou falha de isolamento. Corrigidos a partir dela, com testes de regras ou de navegador, salvo onde indicado:

- Cronômetro com dados inválidos derrubava a tela de toda a família.
- Alteração atrasada podia atingir o cronômetro de outra pessoa.
- Desfazer podia apagar o sono sem religar o cronômetro.
- Registro recusado deixava o cronômetro desligado. A volta automática não tem teste próprio.
- Identificador de cronômetro aceitava valores que impediam encerrar.

Na F1, a revisão não achou falha de isolamento entre famílias. Corrigidos a partir dela e dos testes:

- Aparelho compartilhado podia guardar a sessão de forma permanente após recarregar.
- Conta liberada podia criar famílias sem limite ou incompletas.
- Foto podia ser gravada em criança inexistente.
- "Salvo no aparelho" aparecia antes de a gravação local terminar.
- Ao sair, o botão de entrar surgia um instante antes da recarga.

## Problemas e lacunas conhecidos

- Quatro alertas moderados do `npm audit` vêm do Workbox, usado só no build. A correção sugerida é voltar versões do plugin PWA. Dependências de produção: zero alertas.
- TypeScript em 6.0: o lint ainda não aceita o 7.
- `eslint-plugin-jsx-a11y` não suporta o ESLint 10; acessibilidade é verificada com axe.
- Central de Ajuda do Huckleberry e Google Play não puderam ser lidas; os apps não foram testados diretamente.
- Licença das tabelas da OMS e textos da Caderneta da Criança: confirmar antes da F5.
- Login por popup no PWA do iPhone: testar em aparelho real. Alternativa prevista: Google Identity Services.
- Lembrete com app fechado não é garantido sem serviço adicional.
- Registros anteriores a ontem ficam salvos, mas só aparecerão com o histórico (F5).
- Relógio do aparelho mais de 5 min adiantado faz o registro ser recusado; o app avisa.
- Um editor da família pode criar crianças e registros sem limite (ver arquitetura, seção 4).

## Próximas tarefas

1. Republicar as regras: [SETUP.md](SETUP.md), passo 3, item 4.
2. Usar por um dia inteiro em Android e iPhone reais.
3. Aprovar e iniciar a F3: convite para a família, exportação e exclusão de dados.

## Histórico

| Data | Entrega |
|---|---|
| 23/12/2026 | F2: sono, alimentação, fraldas e resumo do dia |
| 23/12/2026 | F1: login com Google, regras de acesso e perfil da criança |
| 23/12/2026 | F0: projeto, design system, PWA, testes e CI |
| 23/12/2026 | Agentes, skills, pesquisa, arquitetura, plano e documentação inicial |
