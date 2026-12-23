---
name: mobile-first
description: "Regras de uso com uma mão, responsividade e PWA. Use ao criar ou revisar telas do Baby Care."
---

# Mobile first

- Comece em 360 px; depois 390, 768 e 1280 px. Sem rolagem horizontal.
- Alvo de toque mínimo de 48 px. Ações frequentes na metade inferior.
- Barra inferior com áreas seguras; em telas largas, vira navegação lateral.
- Painel inferior no celular, diálogo no desktop. Botão voltar fecha o painel.
- Campo com fonte de 16 px ou mais, para evitar zoom no iPhone. Use `inputmode`.
- Use `dvh` e confira o teclado aberto cobrindo ações.
- Cronômetro deriva de `startAt`; nunca incrementa contador. Deve sobreviver a bloqueio de tela e recarga.
- Gesto sempre tem botão equivalente. Nada depende de hover.

## Verificar
Texto a 200%, orientação paisagem, tema noite, modo avião, app instalado e aparelho real antes de fechar fase.
