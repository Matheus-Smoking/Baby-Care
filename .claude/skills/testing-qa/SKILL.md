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

## Comandos previstos (criados na F0)
`npm run check` (lint, tipos, unidade), `npm run test:rules`, `npm run test:e2e`, `npm run build`.
Informe o resultado real. Não executado não é aprovado.
