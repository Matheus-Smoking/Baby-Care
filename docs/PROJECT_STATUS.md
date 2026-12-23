# Status do projeto

Atualizado em 23/12/2026.

**Situação:** F0 implementada e testada localmente. A publicação depende de ligar o GitHub Pages no repositório.

## Fases de entrega

| Fase | Estado |
|---|---|
| Planejamento | Concluído e aprovado, com D1 a D4 |
| **F0 Fundação** | Código concluído; falta confirmar o site no ar e a aprovação visual |
| F1 Acesso | Próxima; depende do projeto Firebase |
| F2 a F7 | Pendentes |

## Funcionalidades

| Item | Estado |
|---|---|
| INF-1 Fundação | Concluído |
| INF-2 CI e GitHub Pages | Workflow pronto; publicação pendente do Pages |
| INF-4 Design system base | Concluído, exceto `SyncStatus` (F1) e `ChartFrame` (F5), que dependem de dados |
| Demais itens do [plano](implementation/implementation-plan.md) | Pendentes |

Os horários e quantidades em `/#/componentes` são exemplos identificados na própria tela. A vitrine sai da navegação quando o login entrar.

## Testes executados

Em 23/12/2026, Windows, Node 26:

| Comando | Resultado |
|---|---|
| `npm run check` | Aprovado; 39 testes de unidade |
| `npm run build` | Aprovado; 103 KB gzip de JS inicial (limite 220) |
| `npm run test:e2e` | 26 aprovados em 360 px e 1280 px, só Chromium |

Cobertos: limites de camada, três temas com verificação WCAG AA automática, toque mínimo de 48 px, recarga de rota, uso offline, foco e desfazer. **Não testado:** Safari, Firefox, aparelhos reais e instalação do PWA. LCP e INP não foram medidos.

Defeito corrigido: ao fechar um painel, o foco se perdia em vez de voltar ao botão de origem.

## Problemas e lacunas conhecidos

- Quatro alertas moderados do `npm audit` vêm do Workbox, usado só no build. A correção sugerida é voltar versões do plugin PWA. Dependências de produção: zero alertas.
- TypeScript em 6.0: o lint ainda não aceita o 7.
- `eslint-plugin-jsx-a11y` não suporta o ESLint 10; acessibilidade é verificada com axe.
- Central de Ajuda do Huckleberry e Google Play não puderam ser lidas; os apps não foram testados diretamente.
- Licença das tabelas da OMS e textos da Caderneta da Criança: confirmar antes da F5.
- Login por popup no PWA do iPhone: testar em aparelho real na F1.
- Lembrete com app fechado não é garantido sem serviço adicional.
- Java 25 ainda não instalado; necessário para testar as regras na F1.

## Próximas tarefas

1. Ligar o Pages: [SETUP.md, passo 5](SETUP.md#5-configurar-o-github).
2. Criar o projeto Firebase, ativar Google, criar o Firestore e cadastrar as variáveis: passos 1 a 3 e 5.
3. Instalar o Java 25.
4. Iniciar a F1: login, regras, liberação de acesso e perfil da criança.

## Histórico

| Data | Entrega |
|---|---|
| 23/12/2026 | F0: projeto, design system, PWA, testes e CI |
| 23/12/2026 | Agentes, skills, pesquisa, arquitetura, plano e documentação inicial |
