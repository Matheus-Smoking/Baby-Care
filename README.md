# Baby Care

Aplicação web privada e gratuita para acompanhar sono, alimentação, fraldas, crescimento e rotina do bebê.

> **Situação:** pesquisa e planejamento concluídos. A aplicação **ainda não foi implementada**. Veja o [status](docs/PROJECT_STATUS.md).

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

## Instalação, testes e deploy

Os comandos serão criados na fase F0 e documentados aqui quando existirem. Google OAuth, banco e Pages estão em [SETUP.md](docs/SETUP.md).

## Adicionar uma funcionalidade

1. Inclua ou localize o item no [plano](docs/implementation/implementation-plan.md).
2. Siga a skill [`full-development-workflow`](.claude/skills/full-development-workflow/SKILL.md).
3. Atualize o [status](docs/PROJECT_STATUS.md).

## Privacidade

Este repositório é público. Não inclua nomes, fotos, datas de nascimento, exportações ou credenciais em código, issues ou commits.

## Aviso

O Baby Care organiza registros e produz estimativas. Não faz diagnóstico nem substitui orientação pediátrica. Projeto independente, sem vínculo com Napper ou Huckleberry.
