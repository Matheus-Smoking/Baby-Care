---
name: github-pages-deploy
description: "Build, GitHub Actions, base path, PWA e verificação no GitHub Pages. Use para configurar ou depurar publicação do Baby Care."
---

# Deploy no GitHub Pages

- Repositório `Baby-Care`, branch `master`. Base do Vite: `/Baby-Care/` (diferencia maiúsculas).
- Rotas com hash. Assets, manifesto, `scope` e `start_url` respeitam a base.
- Fonte do Pages: **GitHub Actions**.

## Workflow
`.github/workflows/ci.yml`: `check`, `rules` (regras no emulador) e `build` (build + ponta a ponta) em paralelo; `deploy` depende dos três e publica o mesmo artefato testado. As regras do Firestore são publicadas à parte, pelo dono.

- Pull request executa testes e não publica.
- Permissões: `contents: read`; o job de deploy recebe `pages: write` e `id-token: write`.
- Actions fixadas por SHA. Concorrência sem cancelar deploy em andamento.
- Configuração web do Firebase em variáveis do repositório; build falha se faltar (a partir da F1).
- Regras do Firestore são publicadas à parte, com autorização, **antes** do frontend que depende delas.

## Verificar em produção
Abrir, recarregar rota interna, entrar, sair, gravar, abrir offline, instalar, atualizar versão, console limpo.

## Reverter
Reexecutar o deploy do último commit bom. Regras têm histórico no console.
