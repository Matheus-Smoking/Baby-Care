// Roda antes da primeira pintura para não piscar uma tela clara de madrugada.
// A chave precisa ser igual a THEME_KEY em src/app/theme.ts.
try {
  const theme = localStorage.getItem('baby-care:theme');
  if (theme) document.documentElement.dataset.theme = theme;
} catch {
  // Armazenamento bloqueado: segue o tema do aparelho.
}
