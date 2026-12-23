---
name: design-system
description: "Tokens, componentes, linguagem visual e textos do Baby Care. Use ao criar ou alterar interface."
---

# Design system

**Direção:** calma, macia e legível no escuro. Identidade original.

## Tokens
- Definidos em `src/ui/tokens.css` como variáveis semânticas: `surface`, `text`, `accent`, `danger`, `sleep`, `feeding`, `diaper`, `health`, `growth`.
- Nenhuma cor literal em feature.
- Espaço em múltiplos de 4 px. Fonte hospedada no projeto; números tabulares em cronômetros.
- Temas claro, escuro e **noite** (baixo brilho, sem branco puro).

## Componentes base
Button, IconButton, Card, Sheet, Dialog, Field, Stepper, SegmentedControl, DateTimeField, Timer, DayRing, TimelineItem, StatTile, EmptyState, ErrorState, Skeleton, Toast, Checkbox, SyncStatus. Vitrine em `/#/componentes`.
Ainda não criado: ChartFrame (F5).

## Regras
- Uma ação principal por tela.
- Cor sempre acompanhada de ícone ou texto.
- Previsão usa "estimativa", faixa e traço pontilhado. Registro usa forma sólida.
- Skeleton só na primeira carga; com cache, mostrar o dado.
- Animação de 150 a 250 ms, desligada em `prefers-reduced-motion`.
- Contraste AA, foco visível e nome acessível.

## Texto
Curto, gentil e sem culpa: "Ainda não há sonecas hoje", nunca "Você esqueceu". Erro diz o que aconteceu e o que fazer.
