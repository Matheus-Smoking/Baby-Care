---
name: github-pages-deploy
description: "Build, GitHub Actions, base path, PWA e verificação no GitHub Pages. Use para configurar ou depurar publicação do Baby Care."
---

# Deploy no GitHub Pages

- Repositório `Baby-Care`, branch `master`. Base do Vite: `/Baby-Care/` (diferencia maiúsculas).
- Rotas com hash. Assets, manifesto, `scope` e `start_url` respeitam a base.
- Fonte do Pages: **GitHub Actions**.

## Workflow
`checkout → setup-node → npm ci → check → test:rules → build → test:e2e → upload-pages-artifact → deploy-pages`

- Pull request executa testes e não publica.
- Permissões: `contents: read`; o job de deploy recebe `pages: write` e `id-token: write`.
- Actions fixadas por SHA. Concorrência sem cancelar deploy em andamento.
- Configuração web do Firebase em variáveis do repositório; build falha se faltar.
- Regras do Firestore são publicadas à parte, com autorização, **antes** do frontend que depende delas.

## Verificar em produção
Abrir, recarregar rota interna, entrar, sair, gravar, abrir offline, instalar, atualizar versão, console limpo.

## Reverter
Reexecutar o deploy do último commit bom. Regras têm histórico no console.
