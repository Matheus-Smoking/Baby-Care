# Status do projeto

Atualizado em 23/12/2026.

**Situação:** F1 (login, regras e perfil do bebê) pronta em código e testada com emuladores. Falta publicar as regras no Firebase, liberar o primeiro e-mail e testar em celulares reais. Site: https://matheus-smoking.github.io/Baby-Care/

## Fases de entrega

| Fase | Estado |
|---|---|
| Planejamento | Concluído e aprovado, com D1 a D4 |
| **F0 Fundação** | Concluída e publicada |
| **F1 Acesso** | Código concluído; falta validar em Android e iPhone reais |
| F2 a F7 | Pendentes |

## Funcionalidades

| Item | Estado |
|---|---|
| INF-1 Fundação | Concluído |
| INF-2 CI e GitHub Pages | Concluído |
| INF-4 Design system base | Concluído, exceto `ChartFrame` (F5), que depende de dados |
| INF-3 Firebase e repositórios | Concluído; regras aguardam publicação no console |
| AUTH-1 Login com Google | Concluído no emulador; falta aparelho real |
| AUTH-2 Liberação de acesso | Concluído |
| CHILD-1 Família e perfil da criança | Concluído |
| Demais itens do [plano](implementation/implementation-plan.md) | Pendentes |

Os horários e quantidades em `/#/componentes` são exemplos identificados na própria tela, que não aparece na navegação.

## Testes executados

Em 23/12/2026, Windows, Node 26, só Chromium:

| Comando | Resultado |
|---|---|
| `npm run check` | Aprovado; 81 testes de unidade e componente |
| `npm run build` | Aprovado; 135 KB gzip de JS inicial (limite 220). O Firestore, 166 KB, só carrega após o login |
| `npm run test:rules` | 51 aprovados, a maioria tentativas proibidas |
| `npm run test:e2e` | 46 testes. No Windows, 40 passaram; os outros pararam por falta de memória da máquina (o navegador caiu). Resultado oficial: o do CI, que bloqueia a publicação se algum falhar |

Cobertos na F1: conta não liberada, sessão após recarregar, dois aparelhos em sincronia, edição offline e envio posterior, saída com limpeza local, saída em outra aba, aparelho compartilhado, foto e segunda criança. **Não testado:** login Google real, Safari, Firefox, aparelhos reais e instalação do PWA. LCP e INP não foram medidos.

Uma revisão de segurança independente não achou falha de isolamento entre famílias. Corrigidos a partir dela e dos testes:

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
- Um editor da família pode criar crianças sem limite (ver arquitetura, seção 4).

## Próximas tarefas

1. Publicar as regras e liberar o primeiro e-mail: [SETUP.md](SETUP.md), passos 3 e 4.
2. Testar o login em Android e iPhone reais.
3. Aprovar e iniciar a F2: registros do dia a dia.

## Histórico

| Data | Entrega |
|---|---|
| 23/12/2026 | F1: login com Google, regras de acesso e perfil da criança |
| 23/12/2026 | F0: projeto, design system, PWA, testes e CI |
| 23/12/2026 | Agentes, skills, pesquisa, arquitetura, plano e documentação inicial |
