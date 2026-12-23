---
name: performance
description: "Orçamentos e método de medição de bundle, renderização e Firestore. Use ao adicionar dependência, fechar fase ou investigar lentidão."
---

# Performance

## Orçamento
| Métrica | Limite |
|---|---|
| JS inicial (gzip) | 220 KB |
| LCP em celular, 4G simulado | 2,5 s |
| INP | 200 ms |
| CLS | 0,1 |
| Leituras na tela inicial | 200 por abertura |

## Método
1. Medir no build de produção.
2. Achar a causa dominante.
3. Aplicar a menor correção.
4. Medir de novo e registrar antes e depois.

## Padrões
- Rotas, gráficos, sons, guias e curvas da OMS sob demanda.
- Um único relógio compartilhado: 1 s só com cronômetro visível; 60 s para "há quanto tempo"; pausado em segundo plano.
- Uma assinatura por consulta, compartilhada.
- Histórico paginado. Virtualizar só se a medição justificar.
- Imagem redimensionada antes de salvar.
