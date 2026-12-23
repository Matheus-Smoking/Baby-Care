---
name: database-integration
description: "Padrões de Firestore, repositórios, offline, índices, migração e cota. Use ao ler ou gravar dados no Baby Care."
---

# Integração com Firestore

- Só `src/data` importa Firebase.
- Validar na entrada e na saída. Documento inválido vira erro visível, não quebra a lista.
- ID gerado no cliente antes de gravar.
- Operações relacionadas usam `writeBatch`. **Transação não funciona offline:** não usar em registros do dia a dia.
- Editar com atualização de campos alterados, não documento inteiro.
- `serverTimestamp()` em `createdAt` e `updatedAt`; tolerar valor local pendente.
- Não aguardar a promessa da gravação para liberar a tela: offline ela não resolve.
- Toda consulta tem limite ou período. Todo listener tem encerramento.
- Buscar desde 24 h antes do período, para incluir evento que atravessa a meia-noite.

## Mudou o esquema?
Atualize: Zod, regra, teste de regra, índice, exportação, restauração, `schemaVersion` e arquitetura.

## Cota
Informe leituras por abertura de tela. Alerta de projeto: 50% de 50 mil leituras diárias.
