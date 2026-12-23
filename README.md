# Baby Care

Aplicação web privada e gratuita para acompanhar sono, alimentação, fraldas, crescimento e rotina do bebê.

> **Situação:** login, perfil do bebê, registros do dia a dia, convite para a família, backup, exclusão de dados, previsão de sono, histórico, relatórios, crescimento, marcos, alimentos, saúde, descobertas, rotina, plano de sono, lembretes com o app aberto, registro por texto ou voz, sons e guias prontos. Aviso com o app fechado e importação de outros apps **não existem**. Veja o [status](docs/PROJECT_STATUS.md).

## Documentos

| Documento | Conteúdo |
|---|---|
| [Pesquisa](docs/research/product-analysis.md) | Napper, Huckleberry, referências e fontes |
| [Arquitetura](docs/architecture/architecture.md) | Camadas, dados, login, previsão e decisões |
| [Plano](docs/implementation/implementation-plan.md) | Funcionalidades, fases e critérios |
| [Configuração](docs/SETUP.md) | Firebase, Google e GitHub, passo a passo |
| [Status](docs/PROJECT_STATUS.md) | Progresso, testes e próximas tarefas |

## Tecnologias escolhidas

React, TypeScript, Vite, Tailwind CSS, Firebase Authentication, Cloud Firestore, PWA, Vitest, Playwright, GitHub Actions e GitHub Pages. Versões e motivos estão na [pesquisa](docs/research/product-analysis.md#8-pesquisa-técnica).

## Arquitetura em resumo

O site estático roda no GitHub Pages e conversa direto com o Firebase. O acesso é protegido por Security Rules. Cálculos ficam em funções puras, sem IA generativa. Registros funcionam offline e sincronizam depois.

## Instalar localmente

Requer Node.js 22 ou superior e, para os testes com emulador, Java 25. Copie `.env.example` para `.env.local` e preencha com a configuração web do Firebase.

```bash
npm ci
npm run dev
```

Abra `http://localhost:5173/Baby-Care/`.

## Testes

| Comando | O que faz |
|---|---|
| `npm run check` | Formato, lint com limites de camada, tipos e testes de unidade |
| `npm run build` | Build de produção e limite de tamanho do JavaScript |
| `npm run test:rules` | Regras de segurança no emulador, inclusive tentativas proibidas |
| `npm run build:e2e` e `npm run test:e2e` | Testes no navegador, em celular e desktop, com login no emulador |

Na primeira vez, rode `npx playwright install chromium`.

## Deploy

Cada push na `master` roda o workflow [CI](.github/workflows/ci.yml) e, se tudo passar, publica em `https://matheus-smoking.github.io/Baby-Care/`. Pull requests e ramos `trabalho/**` só testam. O Pages precisa estar ligado: veja [SETUP.md](docs/SETUP.md#5-configurar-o-github). Google OAuth e banco também estão lá.

## Adicionar uma funcionalidade

1. Inclua ou localize o item no [plano](docs/implementation/implementation-plan.md).
2. Siga a skill [`full-development-workflow`](.claude/skills/full-development-workflow/SKILL.md).
3. Atualize o [status](docs/PROJECT_STATUS.md).

## Privacidade

Este repositório é público. Não inclua nomes, fotos, datas de nascimento, exportações ou credenciais em código, issues ou commits.

## Aviso

O Baby Care organiza registros e produz estimativas. Não faz diagnóstico nem substitui orientação pediátrica. Projeto independente, sem vínculo com Napper ou Huckleberry.
