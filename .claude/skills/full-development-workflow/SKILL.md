---
name: full-development-workflow
description: "Fluxo obrigatório de ponta a ponta para qualquer funcionalidade ou correção do Baby Care. Use sempre que for implementar, alterar ou corrigir código do projeto."
---

# Fluxo completo de desenvolvimento

Esta skill define a **ordem e as condições de passagem**. As demais explicam como executar cada parte.

| Etapa | O que fazer | Só avance se |
|---|---|---|
| 1. Entender | Ler o item no plano, por ID | Critérios claros e testáveis |
| 2. Analisar | Ler o código afetado e uma feature parecida | Sabe o que reutilizar |
| 3. Impactos | Listar dados, regras, telas, exportação e cota | Nenhuma dependência pendente |
| 4. Planejar | Listar arquivos, passos e testes | Fora do plano aprovado? Pedir decisão |
| 5. Implementar | Domínio → dados e regras → interface | Fatia funciona de ponta a ponta |
| 6. Testar | `testing-qa` | Tudo passa |
| 7. Auditar | `code-audit`; `auth-security` se tocar acesso ou dados | Sem achado crítico ou alto |
| 8. Documentar | `technical-docs` | Status e documentos atualizados |
| 9. Regressão | Suíte completa e build | Tudo passa; console limpo |

## Proporção
- **Pequena** (texto, estilo, defeito local): etapas 1, 2, 5, 6 e 9; status só se mudar algo registrado.
- **Média** (uma feature): todas as etapas, na conversa principal.
- **Grande** (vários módulos): dividir em fatias que terminam funcionando.

## Uso de agentes
Delegue apenas quando houver especialidade ou revisão independente. Passe ID, arquivos e pergunta; não peça para reler o projeto. Revisão de segurança é feita por quem não escreveu a mudança. Dois agentes não editam o mesmo arquivo ao mesmo tempo.

## Pare e pergunte
Mudança de escopo, serviço pago, exclusão de dados, publicação de regras, alteração em console ou afirmação de saúde sem fonte.

## Pronto significa
Critérios atendidos, testes executados com resultado informado, sem placeholder, estados tratados, permissões testadas e documentação atual.
