---
name: code-audit
description: "Auditoria final de qualidade e consistência de uma mudança. Use antes de considerar uma entrega pronta no Baby Care."
---

# Auditoria de código

Revise só a diferença e seus consumidores. Para segurança, aplique também `auth-security`.

## Verificar
1. Atende a cada critério de aceite?
2. Cálculo correto em limites, fuso e lista vazia?
3. Regra ou componente duplicado? Camada violada?
4. Botão sem ação, placeholder, dado fictício, TODO oculto?
5. Falha é visível e recuperável?
6. Listener, timer ou assinatura vazando?
7. Previsão apresentada como fato ou texto que soe como diagnóstico?
8. Novo tipo aparece em histórico, relatórios e exportação?
9. Console limpo?

## Saída
`gravidade · arquivo:linha · problema · como ocorre · correção`

- **Crítica:** vazamento ou perda de dados.
- **Alta:** resultado errado ou fluxo quebrado.
- **Média:** caso raro ou manutenção arriscada.
- **Baixa:** clareza.

Crítica e alta bloqueiam. Não liste preferência de estilo.
