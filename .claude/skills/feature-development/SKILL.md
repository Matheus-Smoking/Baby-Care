---
name: feature-development
description: "Receita para construir uma fatia vertical no Baby Care, do domínio à tela. Use ao escrever o código de uma funcionalidade."
---

# Desenvolvimento de funcionalidade

1. **Tipo e esquema** em `src/domain/<módulo>` com Zod.
2. **Regra pura** e testes, incluindo limites.
3. **Repositório** em `src/data/repositories`; regra e teste de acesso se houver novo campo.
4. **Tela** em `src/features/<módulo>`, com componentes de `src/ui`.
5. **Integração:** linha do tempo, filtros, relatórios e exportação reconhecem o novo dado.

## Registro
- Horário padrão é agora; permitir hora anterior.
- Até 2 toques para o caso comum. Detalhes são opcionais.
- Criar e editar usam o mesmo formulário e a mesma validação.
- Exclusão pede confirmação ou oferece desfazer.
- Bloquear envio duplo e avisar sobre sobreposição, sem apagar nada sozinho.
- Fechar o formulário com dados preenchidos pede confirmação.

## Evite
Cálculo no componente, consulta duplicada, `any`, valor fixo, dado fictício e tela inacabada acessível.
