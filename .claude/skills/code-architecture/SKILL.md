---
name: code-architecture
description: "Limites de camada, organização, nomes e critérios para dependências do Baby Care. Use ao criar módulo, mover código ou adicionar biblioteca."
---

# Arquitetura e organização

Fonte: `docs/architecture/architecture.md`. Leia só as seções necessárias.

- `domain` é puro. `data` conhece Firebase. `features` compõe. `ui` não conhece negócio.
- Uma feature não importa outra. Compartilhe por `domain` ou `ui`.
- Regra de negócio existe em um único lugar.
- Código em inglês; interface em pt-BR; `kebab-case` em arquivos, `PascalCase` em componentes.
- Tipos derivam dos esquemas Zod.
- Extraia abstração no segundo uso real.

## Nova dependência
Aprove apenas se: resolve algo não trivial, licença compatível, manutenção recente, tamanho medido e plataforma não atende. Registre na arquitetura.

## ADR
Necessário ao mudar persistência, autenticação, camada, rota, cálculo versionado ou serviço externo.
