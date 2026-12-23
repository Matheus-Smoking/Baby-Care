# Status do projeto

Atualizado em 23/12/2026.

**Situação:** planejamento entregue, aguardando aprovação. Nenhum código de aplicação foi escrito.

## Fases do pedido

| Fase | Estado |
|---|---|
| 1. Agentes e skills | Concluída |
| 2. Pesquisa | Concluída, com lacunas listadas |
| 3. Planejamento | Concluído, aguardando aprovação |
| 4. Arquitetura e infraestrutura | Projetada; execução pendente (F0 e F1) |
| 5. Desenvolvimento | Pendente (F2 a F7) |
| 6. Qualidade e segurança | Pendente, contínua |
| 7. Deploy e validação | Pendente (início na F0) |

## Funcionalidades

- **Implementadas:** nenhuma.
- **Em desenvolvimento:** nenhuma.
- **Pendentes:** todas as do [plano](implementation/implementation-plan.md).

O login com Google via Firebase está especificado como AUTH-1 e será construído na F1.

## Testes executados

Nenhum teste de aplicação, pois não há código. Verificados nesta etapa: estrutura de agentes e skills, links internos e ausência de dados pessoais nos documentos.

## Problemas e lacunas conhecidos

- Central de Ajuda do Huckleberry e páginas do Google Play não puderam ser lidas; os apps não foram testados diretamente.
- Licença específica das tabelas da OMS e textos dos marcos da Caderneta da Criança precisam ser confirmados antes da F5.
- Login por popup no PWA do iPhone precisa de teste real na F1.
- Lembrete com app fechado não é garantido sem serviço adicional.
- Java não está instalado na máquina de desenvolvimento.
- Compatibilidade entre as versões escolhidas será validada na F0.

## Próximas tarefas

1. Aprovar o plano e as decisões D1 a D4.
2. Configurar Firebase e GitHub conforme [SETUP.md](SETUP.md).
3. Iniciar F0: fundação, CI e design system.
4. Iniciar F1: login, regras e perfil.

## Histórico

| Data | Entrega |
|---|---|
| 23/12/2026 | Agentes, skills, pesquisa, arquitetura, plano e documentação inicial |
