# Análise de produto: Napper e Huckleberry

Pesquisa de 23/12/2026. Preços e planos mudam por país e data.

## 1. Como ler este documento

| Marca | Significado |
|---|---|
| **[O]** | Oficial: site do fabricante, texto do desenvolvedor na App Store, ou trecho da Central de Ajuda exibido na busca |
| **[C]** | Visto nas capturas de tela fornecidas com o pedido |
| **[R]** | Relato de usuário ou resposta do desenvolvedor em avaliação |
| **[T]** | Terceiro. Várias dessas páginas são de apps **concorrentes**: usar com cautela |
| **[NV]** | Não verificado. Não deve ser tratado como fato |

**Lacunas da pesquisa.** A Central de Ajuda do Huckleberry (Zendesk) recusou leitura automatizada (HTTP 403), as páginas do Google Play vieram vazias e o artigo do TechRadar não carregou. Nenhum dos apps foi instalado ou testado. Por isso, campos exatos de alguns formulários e detalhes internos dos algoritmos seguem como [NV]. Os algoritmos são proprietários: o que implementaremos é um método **próprio**, não uma reprodução.

## 2. Resumo

- **Huckleberry** é um rastreador amplo (sono, alimentação, fraldas, ordenha, crescimento, remédios, marcos, penico) com boa base gratuita. O valor pago está na previsão (SweetSpot), no planejador de rotina, nos insights e nos planos de sono.
- **Napper** é focado em sono, com visual noturno e ritmo do dia como elemento central. Previsão personalizada, curso, sons e estatísticas são pagos.
- **Nossa oportunidade:** amplitude do Huckleberry, calma e foco do Napper, previsão que **explica o próprio cálculo**, exportação completa e todos os recursos sem bloqueio.

## 3. Planos e preços observados

| App | Plano | Preço | Fonte |
|---|---|---|---|
| Huckleberry | Free | US$ 0 | [O] |
| | Plus | US$ 11,99/mês ou US$ 68,99/ano | [O] |
| | Premium | US$ 14,99/mês ou US$ 119,99/ano | [O] |
| | Avulsos | "Sleep Improvement Plan" US$ 49,99; "Expedited Service" US$ 19,99 (relação com o Premium não esclarecida) | [O] |
| Napper | Gratuito | US$ 0 | [O] |
| | Unlimited | R$ 359,90/ano no site; teste de 7 dias | [O] |
| | Sleep | US$ 14,99/mês ou US$ 89,99/ano | [O] |
| | Complete | US$ 19,99/mês ou US$ 129,99/ano | [O] |

A App Store não explica a diferença entre os planos Sleep, Complete e Unlimited do Napper.

## 4. Comparação de funcionalidades

G = gratuito, P = pago, ? = existe, plano não confirmado, — = não encontrado (não prova ausência).

| Funcionalidade | Huckleberry | Napper | Observação |
|---|---|---|---|
| Registro de sono | G [O] | G [O] | |
| Rotina por idade | P (Schedule Creator) [O] | G [O] | |
| Previsão personalizada | P (SweetSpot, 2+ meses) [O] | P [O] | |
| Aviso antes da soneca | P, antecedência configurável [O] | ? cerca de 30 min [R] | |
| Quantidade de sonecas configurável | P [O] | [NV] | |
| Janelas personalizadas | P (Custom SweetSpot) [O] | [NV] | |
| Despertares noturnos | [NV] | ? [C][R] | Botão "Night waking" |
| Modo noite | [NV] | ? [C][R] | Entra ao registrar "Bedtime", sai com "Wake up" |
| Amamentação com cronômetro e lados | G [O] | P [C][T] | Cadeado na captura |
| Mamadeira | G, ml/oz [O] | P [C][T] | Tipo de leite [NV] |
| Ordenha | G [O] | P [C] | |
| Sólidos | G: reação, nota, foto, nº de tentativas, alergias [O] | P [C] | |
| Fraldas | G [O] | P [C][T] | Cor e consistência [NV] |
| Temperatura | [NV] | P [C] | |
| Remédios | G, com lembrete [O] | P [C] | |
| Penico, atividades, tempo de bruços | G [O] | — | |
| Contrações (gestação) | G [O] | — | |
| Peso, altura, perímetro cefálico | G [O]; perímetro [NV] | — | Curva usada não informada |
| Marcos | G [O] | — | |
| Relatórios básicos | G [O] | [NV] | |
| Relatórios avançados e tendências | P [O] | P [O] | Fontes de terceiros divergem no Napper |
| Dicas e miniplanos | P (Insights) [O] | P (curso) [O] | |
| Plano de sono personalizado | P Premium [O] | P [O] | |
| Assistente de IA | P Premium (Berry) [O] | ? (Doulores) [O] | |
| Registro por texto, voz ou foto | P [O] | — | |
| Sons para dormir | — | P, 30+ sons [O] | Três gratuitos [T] |
| Várias crianças | G [O] | [NV] | Um site afirma ser Plus, em conflito com a loja |
| Cuidadores | G [O], mesma conta em cada aparelho | ? [O] | |
| Exportação CSV | G ou P não claro [O] | — ; por e-mail ao suporte [T] | |
| Widgets, tela bloqueada, relógio | P [O] | ? [O] | |

## 5. Recursos premium em detalhe

### 5.1 SweetSpot (Huckleberry)
- **Problema:** saber quando o bebê está cansado, mas não exausto.
- **Dados:** registros de sono e referência por idade [O].
- **Lógica conhecida:** parte de janelas adequadas à idade e ajusta aos padrões da criança. Um único sono permite a primeira previsão; soneca curta ou despertar antecipado recalcula o resto do dia [O]. Fórmula, pesos e janela histórica: não divulgados.
- **Interação:** cartão na tela inicial com contagem e horário (ex.: "In 1h 35m") e abas para cenários como 3 ou 4 sonecas [C].
- **Configurações:** número fixo ou faixa de sonecas, horário de dormir, ajuste para mais ou menos, janelas exatas, antecedência do alerta [O].
- **Limites:** a partir de 2 meses; é comparado a uma previsão do tempo e não substitui sinais de sono. Entre 2 e 6 meses recomenda-se combinar janelas e sinais [O].
- **Relatório associado:** existe um comparativo "Wake Windows vs SweetSpot" [O]; conteúdo [NV].

### 5.2 Schedule Creator (Huckleberry)
- **Problema:** visualizar o dia inteiro e planejar em torno de um horário de dormir.
- **Dados:** hora de acordar, número de sonecas, janelas por idade ou manuais [O].
- **Resultado:** rotina **estática**, baseada em médias. Precisa de revisão periódica e pode divergir do SweetSpot, que reage aos registros [O].

### 5.3 Insights, relatórios e planos (Huckleberry)
- **Insights:** dicas e miniplanos por idade e padrões, cobrindo sono, alimentação, sólidos e crescimento, até 17 ou 18 meses (as páginas oficiais divergem) [O].
- **Enhanced Reports:** tendências de sono, alimentação e crescimento, 2+ meses [O].
- **Sleep Plans:** plano elaborado por especialistas, com acompanhamentos [O]. Questionário e prazo de 1 a 3 dias [T].
- **Berry:** chat que usa os dados da criança e também cria registros [O].

### 5.4 Rotina personalizada (Napper)
- **Dados:** sonos registrados; pede cerca de 3 a 7 dias para calibrar [O].
- **Lógica conhecida:** usa as janelas observadas em vez de uma tabela fixa e se ajusta ao crescimento [O]. Recalcula com despertar, hora de dormir e duração das sonecas [R].
- **Definição de janela:** do despertar até ser colocado para dormir; a mamada conta enquanto o bebê mama ativamente [O].
- **Limites declarados:** há pouca pesquisa sobre janelas de sono, os intervalos não são metas rígidas e rotinas não são recomendadas antes de 8 a 12 semanas [O].

### 5.5 Curso, sons e tendências (Napper)
- **Curso:** quatro capítulos sobre despertares noturnos (o que são, por que ocorrem, quando diminuem, como reduzir), em textos curtos [O].
- **Sons:** ruído branco e rosa, batimento, útero, chuva, canções [O]. Temporizador e tela bloqueada [T].
- **Tendências:** gráficos de dia e noite [O]. Um usuário critica o sono noturno dividido entre datas, que dificulta saber a que noite pertence [R].

## 6. UI/UX

| Aspecto | Huckleberry | Napper | Decisão |
|---|---|---|---|
| Tela inicial | Previsão no topo e lista de categorias em blocos grandes e coloridos [C] | Círculo do sono com tempo decorrido e eventos ao redor [C] | Anel do dia próprio + cartões "último/próximo" |
| Navegação | Troca de criança no topo [C] | Barra inferior: início, sons, **+** central, gráficos, perfil [C] | Barra inferior com ação central |
| Registro | Um toque por categoria [C] | Painel inferior com grade de ícones [C] | Grade em painel inferior, com atalhos na tela inicial |
| Cores | Uma cor por categoria, fundo claro [C] | Azul-noite profundo, alto foco [C] | Cor por categoria sobre base neutra; tema noturno de baixo brilho |
| Entrada de números | Roda ou teclado [O] | [NV] | Botões ± , valores recentes e teclado |
| Histórico | Visões de dia, semana e lista [O] | Gráfico e histórico separados [R] | Linha do tempo e calendário; noite nunca é partida |
| Recursos bloqueados | Planos | Cadeados na grade [C] | Nenhum bloqueio |

**Aproveitar:** previsão em primeiro plano, registro em um toque, cor consistente, modo noite automático, tema escuro real.
**Evitar (queixas encontradas):** edição difícil de pausas de amamentação, duplicidade entre dois cuidadores, noite dividida por data, contagem diferente entre visões, sessão encerrada sem aviso [R][O].

**Originalidade.** Não usaremos nomes (SweetSpot, Berry, Doulores), mascotes, textos, ilustrações, sons ou paletas dos apps.

## 7. Referências de domínio

### 7.1 Sono total em 24 h (AASM)
4 a 12 meses: 12 a 16 h. 1 a 2 anos: 11 a 14 h. 3 a 5 anos: 10 a 13 h, incluindo sonecas. **Sem recomendação na página para menos de 4 meses**: o app não mostrará meta nessa idade.

### 7.2 Janelas acordado

| Idade | Napper | Cleveland Clinic |
|---|---|---|
| 0 a 1 mês | 35 a 60 min | 30 a 60 min |
| 1 a 3 meses | 60 a 90 min | 1 a 2 h |
| 3 a 4 meses | 75 a 120 min | 1,25 a 2,5 h |
| 5 a 7 meses | 2 a 3 h | 2 a 4 h |
| 7 a 10 meses | 2,5 a 3,5 h | 2,5 a 4,5 h |
| 10/11 a 12/14 meses | 3 a 4 h | 3 a 6 h |
| 14 a 24 meses | 4 a 6 h | — |

As fontes divergem e a evidência é limitada. São **ponto de partida editável**, não norma. O número de sonecas por idade também varia entre fontes, portanto será uma faixa configurável.

### 7.3 Crescimento
- Padrões da OMS (0 a 5 anos), separados por sexo: peso, comprimento/altura e perímetro cefálico. Tabelas de escore-z e percentis em planilhas oficiais.
- Versão LMS mensal de 0 a 24 meses, com fórmulas, publicada pelo CDC. `z = ((X/M)^L − 1)/(L·S)`, ou `ln(X/M)/S` se L = 0.
- Caso de teste oficial: menino, 9 meses, 9,7 kg → z ≈ 0,207. Usa a tabela americana (CDC 2000), e não a da OMS: serve só para conferir a fórmula.
- **Licença, conferida em 23/12/2026:** os [arquivos usados](https://www.cdc.gov/growthcharts/who-data-files.htm) são publicados pelo CDC, cujo material é [de domínio público, com atribuição e sem endosso](https://www.cdc.gov/other/agencymaterials.html). A OMS usa CC BY-NC-SA 3.0 IGO em geral: uso não comercial, com atribuição. O app cita as duas e não é comercial.
- Os 1.350 percentis impressos nesses arquivos foram recalculados com L, M e S; a maior diferença relativa foi de 0,00005%.
- Prematuros: material brasileiro orienta usar idade corrigida (idade cronológica menos o que faltou para 40 semanas).

### 7.4 Marcos
Referência: [**Caderneta da Criança**, 7ª edição revisada, 2025](https://bvsms.saude.gov.br/bvs/publicacoes/caderneta_crianca_menina_passaporte_cidadania_7edrev.pdf), páginas 81 a 83, com 48 marcos até 42 meses. Licença CC BY-NC-SA 4.0. Os textos do app são resumos próprios; a adaptação segue a mesma licença. A Caderneta manda usar idade corrigida em prematuros. O instrumento de classificação dela é para profissionais e não foi incluído.

### 7.4.1 Febre, alimentos e emergência
- **Febre:** a definição varia. Um [texto da SBP para famílias](https://www.sbp.com.br/pediatria-para-familias/cuidados-com-a-saude/febre-cuidado-com-a-febrefobia/) usa acima de 37,8 °C; um documento da SBP de 2021 usa axilar acima de 37,3 °C. Por isso o app não chama nenhum valor de febre. Só alerta o que o primeiro texto lista para menores de 3 meses: acima de 38 °C ou abaixo de 35,5 °C.
- **Início dos alimentos:** aos 6 meses, pelo [Guia Alimentar do Ministério da Saúde](https://portaldeboaspraticas.iff.fiocruz.br/wp-content/uploads/2019/11/guia_da_crianca_2019.pdf).
- **Alergênicos:** grupos citados pelo [CDC](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-what-and-how-to-introduce-solid-foods.html) e pelo [NHS](https://www.nhs.uk/conditions/anaphylaxis/). As palavras que ligam o texto digitado ao grupo são nossas.
- **Sinais graves:** NHS, na mesma página, cuja revisão estava marcada para 21/06/2026. O número é o [SAMU 192](https://www.gov.br/saude/pt-br/composicao/saes/samu-192).

### 7.4.2 Sono, rotina e ruído
Lidas em 23/12/2026. Os textos do app são resumos próprios, com a fonte ao lado.
- **Sono seguro:** [SBP](https://www.sbp.com.br/bebe-deve-dormir-de-barriga-para-cima-ou-de-lado-pediatras-reforcam-recomendacoes-para-o-sono-seguro/) e [CDC](https://www.cdc.gov/sudden-infant-death/sleep-safely/index.html).
- **Adormecer e despertares:** [NHS](https://www.nhs.uk/baby/caring-for-a-newborn/helping-your-baby-to-sleep/) e [AAP](https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/Getting-Your-Baby-to-Sleep.aspx). Sinais de sono: [Cleveland Clinic](https://health.clevelandclinic.org/wake-windows-by-age).
- **De duas sonecas para uma:** em geral entre 15 e 18 meses, segundo o [Boys Town](https://www.boystownhospital.org/knowledge-center/transitioning-two-naps-to-one).
- **Ruído:** a pelo menos 2 m do berço e abaixo de 50 a 60 dB, segundo o [Nationwide](https://www.nationwidechildrens.org/babys-sleep-noise-machine-loud/) e o [Henry Ford](https://www.henryford.com/blog/2026/06/are-white-noise-machines-safe-for-your-baby). O app não mede decibéis e não oferece volume alto.
- **Limites das descobertas e do planejador** (dias mínimos, mudança mínima) são escolhas nossas, não recomendações de saúde.

### 7.5 Privacidade
A LGPD trata dado de saúde como sensível e exige que dados de crianças sigam seu melhor interesse, com consentimento de responsável como base típica. O art. 4º, I exclui o uso por pessoa natural para fins exclusivamente particulares [confirmar no texto oficial]. Aplicaremos as proteções mesmo assim. Não é parecer jurídico.

## 8. Pesquisa técnica

### 8.1 Firebase x Supabase

| Critério | Firebase (Spark) | Supabase (Free) |
|---|---|---|
| Banco | Firestore, 1 GiB | Postgres, 500 MB |
| Operações | 50 mil leituras, 20 mil gravações e 20 mil exclusões por dia | Sem cota equivalente na página |
| Tráfego | 10 GiB/mês | 5 GB |
| Usuários | 50 mil/mês | 50 mil/mês |
| Login Google | Nativo | Nativo |
| Autorização | Security Rules | Row Level Security |
| Offline na web | **Nativo**, com fila de gravações | Exige solução própria |
| Inatividade | Sem pausa citada na página | **Pausa após 1 semana** |
| Arquivos | Não incluído no Spark | 1 GB |
| Funções | Não incluídas no Spark | 500 mil chamadas |
| Backup automático | Não assumir no Spark | Não incluído |
| Exportação | Pela própria aplicação | SQL padrão |
| Dependência | Alta, NoSQL proprietário | Menor, Postgres |

**Escolha: Firebase**, conforme solicitado e também pelo mérito: registrar de madrugada com sinal ruim depende de funcionamento offline. Custos aceitos: sem armazenamento de arquivos, sem funções de servidor e maior dependência do fornecedor, mitigada por camada de repositório e exportação JSON/CSV.

### 8.2 Bibliotecas (versões consultadas no npm em 23/12/2026)

| Escolha | Versão | Licença | Motivo |
|---|---|---|---|
| React + TypeScript | 19.3 / 6.0 | MIT / Apache-2.0 | Componentes e tipagem do domínio |
| Vite | 8.4 | MIT | Build estático, `base` configurável |
| React Router | 8.5 | MIT | Rotas com hash, compatíveis com Pages |
| Tailwind CSS | 4.3 | MIT | Tokens em CSS, sem runtime |
| Radix Dialog | 1.3 | MIT | Foco e acessibilidade em painéis e modais |
| Lucide | 1.x | ISC | Ícones consistentes |
| Firebase JS SDK | 13.5 | Apache-2.0 | Auth e Firestore |
| Zod | 4.6 | MIT | Validação nas bordas (formulário, banco, importação) |
| date-fns + @date-fns/tz | 4.4 / 1.5 | MIT | Fuso IANA explícito |
| Recharts | 3.11 | MIT | Avaliado e não usado: os gráficos são SVG e HTML próprios |
| vite-plugin-pwa | 2.0 | MIT | Instalação e cache; aceita Vite 8 |
| Vitest, Testing Library, fast-check | 5.1 / 16.3 / 5.0 | MIT | Unidade, componentes, propriedades |
| Playwright + axe | 1.66 / 4.14 | Apache-2.0 / MPL-2.0 | Ponta a ponta e acessibilidade |
| firebase-tools, rules-unit-testing | 16.0 / 6.0 | MIT / Apache-2.0 | Emuladores e testes de regras |

**Ajuste da F0:** TypeScript fica em 6.0 porque o typescript-eslint 8.77 exige versão menor que 6.1. Reavaliar o 7 quando houver suporte.

**Descartadas:** gerenciador de estado global (o SDK e o React bastam), react-hook-form (formulários curtos), Motion (CSS atende), Vaul (última publicação em 2024), uPlot e visx (duplicariam gráficos), i18next (só pt-BR no início).

### 8.3 Limites da plataforma
- GitHub Pages: site até 1 GB, 100 GB/mês, sem cabeçalhos HTTP próprios. **No GitHub Free o repositório precisa ser público.** O código fica visível; os dados não.
- `signInWithRedirect` tem problemas fora do Firebase Hosting porque navegadores bloqueiam armazenamento de terceiros. O caminho simples é `signInWithPopup`.
- Agendar notificação com o app fechado exige servidor de push. A API de agendamento local não é uma base confiável.

## 9. O que será implementado

Detalhes em [implementation-plan.md](../implementation/implementation-plan.md).

| Origem | Recurso próprio |
|---|---|
| SweetSpot, rotina do Napper | Previsão explicável, com faixa e confiança |
| Schedule Creator | Planejador de rotina |
| Modo noite e despertares | Modo noite automático |
| Todos os rastreadores | Sono, peito, mamadeira, ordenha, sólidos, fralda, temperatura, remédio, penico, atividades, tempo de bruços, contrações |
| Enhanced Reports, Trends | Relatórios e comparações completos |
| Insights | Insights determinísticos com evidência |
| Sleep Plan | Plano guiado por questionário e regras, sem alegar avaliação de especialista |
| Curso | Guias curtos originais, com fontes |
| Sons | Sons gerados no aparelho |
| Registro por texto | Interpretador em português, sem IA |
| Crescimento e marcos | OMS e Caderneta da Criança |
| Cuidadores | Contas individuais com papéis e convite |
| Exportação | CSV e JSON, com restauração |

## 10. O que não será implementado como no original

| Recurso | Justificativa | Alternativa |
|---|---|---|
| Chat de IA | Exige backend, custo e envio de dados sensíveis; risco de orientação incorreta | Insights e guias |
| Registro por foto com IA | Mesmos motivos | Texto rápido |
| Plano feito por especialista | É serviço humano | Plano guiado transparente |
| Widgets, Live Activities, Apple Watch, Siri | Indisponíveis para aplicação web | Atalhos do ícone do PWA |
| Alerta garantido com app fechado | Não há servidor no plano gratuito | Aviso com app aberto e calendário; push como decisão futura |
| Muitas fotos | Storage não está no Spark | Avatar e fotos pequenas comprimidas, com limite |
| Importar dados do Huckleberry/Napper | Formato não verificado | Reavaliar com um arquivo real |

## 11. Fontes

**Huckleberry (oficial):** [SweetSpot](https://huckleberrycare.com/product/sweetspot) · [Como usar](https://huckleberrycare.com/blog/how-to-use-our-magical-sleep-predictor-sweetspot) · [Plus](https://huckleberrycare.com/product/plus) · [Preços](https://huckleberrycare.com/pricing) · [App Store](https://apps.apple.com/us/app/huckleberry-baby-child/id1169136078) · [Schedule Creator](https://huckleberrycare.com/blog/visualize-your-daily-schedule-with-schedule-creator) *(trecho)* · [Faixa etária](https://huckleberry.zendesk.com/hc/en-us/articles/39174325077139-What-age-range-is-SweetSpot-for) *(trecho)* · [Exportação](https://huckleberry.zendesk.com/hc/en-us/articles/5055945148819-Can-I-export-my-data-from-the-app) *(trecho)*

**Napper (oficial):** [Site](https://napper.app/) · [Preços](https://napper.app/en/pricing/) · [Janelas de sono](https://napper.app/en/blog/baby-sleep/wake-windows-by-age/) · [App Store](https://apps.apple.com/us/app/napper-baby-sleep-tracker/id1491340863)

**Terceiros:** [Gear Guide](https://thegearguidebook.com/huckleberry-plus-vs-premium/) · [Robin Baby](https://www.robinbaby.com/blog/napper-app/) (concorrente) · [Cocoo](https://cocooapp.com/compare/napper/) (concorrente) · [Pixy](https://www.pixykid.com/blog/is-napper-free) (concorrente)

**Saúde:** [OMS, padrões](https://www.who.int/tools/child-growth-standards/standards) · [OMS, licença](https://www.who.int/about/policies/publishing/copyright) · [CDC, dados LMS](https://www.cdc.gov/growthcharts/who-data-files.htm) · [CDC, marcos](https://www.cdc.gov/act-early/milestones/index.html) · [AASM](https://aasm.org/recharge-with-sleep-pediatric-sleep-recommendations-promoting-optimal-health/) · [Cleveland Clinic](https://health.clevelandclinic.org/wake-windows-by-age) · [Caderneta da Criança](https://www.gov.br/saude/caderneta-digital-da-crianca) *(localizada, a ler)* · [GHC 2023, idade corrigida](https://escolaghc.ghc.com.br/natsghc/Aten%C3%A7%C3%A3o%20%C3%A0%20Sa%C3%BAde%20da%20Crian%C3%A7a%200-12%20anos%202023.pdf) *(trecho)*

**Técnica:** [Firebase, preços](https://firebase.google.com/pricing) · [Login e redirecionamento](https://firebase.google.com/docs/auth/web/redirect-best-practices) · [Login Google](https://firebase.google.com/docs/auth/web/google-signin) · [Offline](https://firebase.google.com/docs/firestore/manage-data/enable-offline) · [Regras](https://firebase.google.com/docs/firestore/security/rules-conditions) · [Chaves de API](https://firebase.google.com/docs/projects/api-keys) · [App Check](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) · [Emuladores](https://firebase.google.com/docs/emulator-suite/install_and_configure) · [Regiões](https://firebase.google.com/docs/firestore/locations) · [Supabase, preços](https://supabase.com/pricing) · [Pages, limites](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Pages, planos](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) · [Notification Triggers](https://developer.chrome.com/docs/web-platform/notification-triggers)

**LGPD:** [ANPD, nota técnica](https://www.gov.br/anpd/pt-br/acesso-a-informacao/participacao-social/outras-acoes/ts-05-2022-nota-tecnica-34-de-abertura.pdf/@@display-file/file) *(trecho)*
