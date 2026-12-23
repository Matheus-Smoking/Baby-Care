---
name: auth-security
description: "Checklist de login Firebase, Security Rules, convites, privacidade e segredos. Use em mudanças de acesso ou dados pessoais."
---

# Autenticação e segurança

## Login
- Google por popup, iniciado por toque. Escopos básicos.
- Não decidir rota enquanto o estado for `loading`.
- Sair encerra listeners e limpa cache; avisar se houver gravação pendente.
- Erros de popup bloqueado, fechado, sem rede e domínio não autorizado têm mensagem própria.

## Regras
- Negação por padrão. Interface não é proteção.
- Validar associação, papel, campos permitidos, tipos, tamanho e limites.
- `createdBy` e `createdAt` imutáveis; `updatedAt == request.time`.
- Consulta precisa ser compatível com a regra; regra não filtra.

## Testes negativos obrigatórios
Anônimo; outra família; viewer gravando; caregiver mudando papel; convite expirado, usado ou de outro e-mail; usuário sem liberação criando família; campo extra; autoria forjada; ex-membro.

## Segredos e privacidade
- Configuração web do Firebase pode ser pública. Conta de serviço, token e chave privada, nunca.
- Sem dados reais em testes, logs, URLs, issues ou documentos: o repositório é público.
- Coletar só o necessário. Exportação e exclusão completas.
- Sem `dangerouslySetInnerHTML`. Neutralizar fórmulas em CSV.
