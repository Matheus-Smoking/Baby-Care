# Status do projeto

Atualizado em 23/12/2026.

**Situação:** F6 e F7 concluídas, versão 0.7.0, menos dois itens que dependem do usuário: PUSH-1 e IMP-1. **As regras do banco mudaram:** republicá-las uma vez no console vale para F5, F6 e F7. Sem isso, são recusados medidas, temperatura, remédio, refeição, conquistas, fotos, ordenha, atividades, bruços, penico, contrações, atalhos, rotina e plano de sono. Site: https://matheus-smoking.github.io/Baby-Care/

## Fases de entrega

| Fase | Estado |
|---|---|
| Planejamento | Concluído e aprovado, com D1 a D4 |
| **F0 Fundação** | Concluída e publicada |
| **F1 Acesso** | Concluída e em uso com conta real; falta validar em Android e iPhone |
| **F2 Uso diário** | Código concluído; falta republicar as regras e usar em celulares reais |
| **F3 Família e dados** | Código concluído; falta testar com dois celulares |
| **F4 Sono inteligente** | Código concluído e medido com dados simulados; falta republicar as regras e medir com registros reais |
| **F5 Acompanhamento** | Código concluído; falta republicar as regras e usar com registros reais |
| **F6 Avançado** | Código concluído; falta republicar as regras e usar em celulares reais |
| **F7 Refinamento** | CONT-1, PWA-2 e VOICE-1 concluídos; PUSH-1 e IMP-1 aguardam o usuário |

## Funcionalidades

| Item | Estado |
|---|---|
| INF-1 Fundação | Concluído |
| INF-2 CI e GitHub Pages | Concluído |
| INF-4 Design system base | Concluído |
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
| FAM-1 Compartilhamento | Concluído |
| PRIV-1 Backup e exclusão | Concluído |
| SEC-1 Endurecimento | CSP, auditoria de dependências e restrição da chave concluídas; a chave foi conferida em 23/12/2026: aceita o site e recusa outras origens. App Check opcional, desligado e não exercitado |
| SLP-2 Estatísticas de sono | Concluído, para os 7 dias anteriores |
| SLP-3 Ajustes de sono | Concluído; gravar depende das regras novas |
| SLP-4 Previsão | Concluído |
| SLP-5 Previsto e real | Concluído |
| HIST-1 Histórico | Concluído |
| REP-1 Relatórios | Concluído; o limite de 2 s para 30 dias não foi medido |
| GROW-1 Crescimento | Concluído; curvas da OMS de 0 a 24 meses, depois só as medidas |
| MILE-1 Marcos | Concluído; 48 marcos da Caderneta, até 42 meses |
| FEED-3 Alimentação complementar | Concluído |
| HLT-1 Temperatura e remédios | Concluído |
| INS-1 Descobertas | Concluído; 6 comparações entre duas semanas |
| ROU-1 Rotina do dia | Concluído |
| PLAN-1 Plano de sono | Concluído |
| FEED-4 Ordenha | Concluído |
| ACT-1 Atividades, bruços e penico | Concluído |
| REP-2 Relatório para consulta | Concluído |
| NOTIF-1 Lembretes | Concluído com o app aberto; notificação do sistema não testada em celular |
| QUICK-1 Registro por texto | Concluído; remédio por texto é recusado de propósito |
| SND-1 Sons | Concluído; tela bloqueada não testada em celular |
| GUIDE-1 Guias | Concluído |
| CONT-1 Contrações | Concluído |
| VOICE-1 Ditado | Concluído; microfone real não testado |
| PWA-2 Atalhos e instalação | Concluído; não testado em Android nem iPhone |
| PUSH-1 Aviso com o app fechado | **Não feito:** exige serviço externo aprovado (decisão D3) |
| IMP-1 Importar do Huckleberry | **Não feito:** exige um arquivo real exportado |

Os horários e quantidades em `/#/componentes` são exemplos identificados na própria tela, que não aparece na navegação.

## Testes executados

Em 23/12/2026, Windows, Node 26, só Chromium:

| Comando | Resultado |
|---|---|
| `npm run check` | Aprovado; 344 testes de unidade e componente |
| `npm run build` | Aprovado; 136 KB gzip de JS inicial (limite 220). O Firestore, 166 KB, só carrega após o login |
| `npm run test:rules` | 208 aprovados, a maioria tentativas proibidas |
| `npm run test:e2e` | 92 aprovados no CI, em celular e desktop. No Windows de desenvolvimento, falta memória para a suíte |

Cobertos na F1: conta não liberada, sessão após recarregar, dois aparelhos em sincronia, edição offline e envio posterior, saída com limpeza local, saída em outra aba, aparelho compartilhado, foto e segunda criança. Na F2: cronômetros após recarregar, despertar, troca de lado, repetição da mamadeira, edição, exclusão e desfazer, dia offline com recarga, encerramento em dois aparelhos, cronômetro inválido e separação entre crianças. Na F3: convite com duas contas, link reutilizado, mudança de papel, remoção, transferência, saída, backup com restauração, exclusão de criança e conta, e exclusão retomada. Na F4: recém-nascido só com faixa, previsão com histórico, explicação, comparação, ajustes com valores inválidos e volta ao automático. Na F5: registro de 6 meses atrás, noite inteira no histórico, relatórios iguais aos registros, medidas com percentil, conquista, refeição com foto e sintoma, temperatura e dose repetida. Na F6 e F7: atalhos, texto rápido, rotina, plano, contrações, lembrete único com duas abas, sons, impressão em A4, descobertas, guias sem internet e atalhos do ícone. Os 1.350 percentis impressos nas tabelas da OMS foram recalculados, com diferença máxima de 0,00005%. **Não testado:** Safari, Firefox, aparelhos reais e instalação do PWA. LCP e INP não foram medidos.

### Qualidade da previsão

Medida em 23/12/2026 com 14 dias **simulados** de um bebê de 6 meses, 20 variações por perfil. Não são dados reais: mostram que o método funciona, e não o erro que cada família verá. Para repetir: `MEDIR=1 npx vitest run src/domain/sleep --reporter=verbose`.

| Perfil simulado | Erro médio | Só a tabela da idade | Dentro da faixa | Usou o histórico |
|---|---|---|---|---|
| Igual à referência | 14 min | 14 min | 88% | 4 de 20 |
| Cansa antes | 12 min | 45 min | 91% | 20 de 20 |
| Aguenta mais | 15 min | 44 min | 91% | 20 de 20 |
| Muda de ritmo | 19 min | 23 min | 81% | 20 de 20 |
| Muito irregular | 41 min | 38 min | 74% | 2 de 20 |

Quando o histórico não supera a tabela, o app usa a tabela. A mesma comparação, com os registros da própria criança, aparece em **Sono em detalhes**.

A revisão de segurança da F5 não achou falha de isolamento nem de papéis. Corrigidos a partir dela:

- Foto e registro eram gravados em separado: a foto podia sobrar no banco sem dono. Agora vão no mesmo lote.
- Sem internet, editar um registro podia perder a foto ainda não baixada.
- Backup alterado, com data futura, impedia a restauração inteira.
- As regras não conferiam o conteúdo da lista de alimentos.
- A data do último backup sobrava no aparelho após sair.

A revisão de segurança da F4 não achou falha de isolamento nem de papéis. Corrigidos a partir dela: a marca de leitura do histórico sobrava no aparelho após sair, e uma falha ao gravá-la derrubaria a previsão (esta sem teste próprio).

A revisão de segurança da F3 não achou falha de isolamento nem escalada para dono. Corrigidos a partir dela:

- Cuidador podia cancelar a exclusão de uma criança.
- Convite antigo continuava valendo após um novo para o mesmo e-mail.
- Membros ficavam presos se a exclusão da família parasse no meio.
- Transferir a responsabilidade não exigia login recente.
- E-mails de convites vencidos ficavam guardados.
- Exclusão de conta interrompida não oferecia terminar.

Os testes também mostraram que a CSP bloqueava a checagem de internet do Firestore.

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
- Login por popup no PWA do iPhone: testar em aparelho real. Alternativa prevista: Google Identity Services.
- Lembrete só chega com o app aberto; em segundo plano o celular pode suspendê-lo. Horário fixo pode ir para o calendário.
- Alguns celulares param o som quando a tela bloqueia. Comportamento por plataforma ainda não medido.
- O ditado depende do navegador; o Firefox não tem, e o botão some.
- O alerta de dose repetida só enxerga o que já chegou ao aparelho: sem internet, a dose dada por outra pessoa pode não aparecer.
- Foto de refeição ou conquista ainda não baixada não abre sem internet.
- Backup acima de 80 MB, cerca de 1.000 fotos, não é gerado; o app avisa.
- O grupo de alergênico depende do nome escrito: prato com ingrediente não citado não é contado.
- Registro de mais de 2 dias atrás, feito por outra pessoa, só entra na previsão deste aparelho no dia seguinte.
- A previsão não vê sono que não foi registrado. Intervalo longo demais é descartado como lacuna.
- Relógio do aparelho mais de 5 min adiantado faz o registro ser recusado; o app avisa.
- Um editor da família pode criar crianças e registros sem limite (ver arquitetura, seção 4).

## Próximas tarefas

1. Republicar as regras: [SETUP.md](SETUP.md), passo 3, item 4.
2. Enviar o convite e usar em dois celulares reais.
3. Conferir o erro da previsão com duas semanas de registros reais e recalibrar, se preciso.
4. Testar em Android e iPhone: instalação, notificação, som com a tela bloqueada, ditado e impressão.
5. Decidir sobre o aviso com o app fechado (PUSH-1) e, se quiser importar, enviar um arquivo exportado (IMP-1).

## Histórico

| Data | Entrega |
|---|---|
| 23/12/2026 | F6 e F7: descobertas, rotina, plano, ordenha, atividades, consulta, lembretes, texto e voz, sons, guias, contrações e instalação |
| 23/12/2026 | F5: histórico, relatórios, crescimento, marcos, alimentos e saúde |
| 23/12/2026 | F4: previsão de sono, ajustes e médias |
| 23/12/2026 | F3: família, convites, backup e exclusão de dados |
| 23/12/2026 | F2: sono, alimentação, fraldas e resumo do dia |
| 23/12/2026 | F1: login com Google, regras de acesso e perfil da criança |
| 23/12/2026 | F0: projeto, design system, PWA, testes e CI |
| 23/12/2026 | Agentes, skills, pesquisa, arquitetura, plano e documentação inicial |
