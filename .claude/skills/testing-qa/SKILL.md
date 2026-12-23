---
name: testing-qa
description: "Estratégia, casos obrigatórios e comandos de teste do Baby Care. Use ao validar qualquer mudança."
---

# Testes e QA

| Nível | Ferramenta | Alvo |
|---|---|---|
| Domínio | Vitest, fast-check | Cálculos, limites, propriedades |
| Regras | Emulador, rules-unit-testing | Permitido e negado |
| Componentes | Testing Library | Interação e estados |
| Fluxos | Playwright, axe | Caminhos críticos e acessibilidade |

## Casos obrigatórios
- Sono que atravessa meia-noite, mês e ano; soma por dia igual à duração total.
- `America/Sao_Paulo`, `UTC` e um fuso com horário de verão.
- Fim antes do início, sobreposição, duração zero e registro esquecido aberto.
- Vazio, um registro e muitos registros.
- Offline: criar, editar, encerrar, reconectar sem duplicar.
- Dois cuidadores encerrando juntos.
- Previsão sem dados, com lacunas e sem acesso ao futuro.

## Regras
- Relógio e fuso controlados. Sem espera fixa.
- Dados sintéticos com nomes evidentemente fictícios.
- Emulador usa projeto `demo-*`; teste nunca acessa produção.
- Defeito corrigido ganha teste de regressão.

## Comandos
`npm run check` (formato, lint, tipos, unidade), `npm run build`, `npm run test:e2e` (exige `build` e `build:e2e` antes), `npm run test:rules`. Os dois últimos usam os emuladores (Java 25) nas mesmas portas: nunca ao mesmo tempo.
Rode `check` em paralelo com `build` + `test:e2e`: não dependem um do outro.
Informe o resultado real. Não executado não é aprovado.
