# Arquitetura

Como o sistema funciona por dentro. Os motivos de cada escolha estão em [decisões](decisoes.md).

## 1. Visão geral

Um único aplicativo Next.js na Vercel e um projeto Supabase. Não há servidor próprio para manter.

```mermaid
graph TD
    Cliente["Celular do cliente"] --> Loja
    Dono["Celular ou computador do dono"] --> Painel
    subgraph Vercel
        Loja["Loja<br/>app/(store)"]
        Painel["Painel<br/>app/admin"]
        Acoes["Server Actions<br/>validação e permissão"]
        Loja --> Acoes
        Painel --> Acoes
    end
    subgraph Supabase
        Funcoes["Funções SQL<br/>create_order, set_order_status"]
        Banco[("PostgreSQL<br/>com RLS")]
        Auth["Auth"]
        Fotos["Storage"]
        Tempo["Realtime"]
        Funcoes --> Banco
        Banco --> Tempo
    end
    Loja -- "lê o cardápio" --> Banco
    Acoes --> Funcoes
    Painel --> Auth
    Loja --> Fotos
    Tempo -- "pedido novo" --> Painel
    Tempo -- "status mudou" --> Loja
```

O tamanho combina com o problema: um restaurante, dezenas ou centenas de pedidos por dia. Dividir em serviços só somaria pontos de falha.

## 2. Onde roda cada coisa

| O quê | Onde | Por quê |
| --- | --- | --- |
| Páginas da loja | Server Components, já prontas na rede da Vercel | Abrem rápido e aparecem no Google |
| Banner, carrinho, busca, formulários | Client Components pequenos | Precisam de toque e estado |
| Nome e preço no carrinho | `/api/catalogo`, buscado uma vez por visita | O aparelho guarda só a escolha ([decisão 19](decisoes.md)) |
| Prato que parece ter saído do cardápio | `/api/catalogo/agora`, que lê o banco na hora | O carrinho só tira um prato depois de confirmar ([decisão 30](decisoes.md)) |
| Aberto ou fechado, status do pedido | Servidor, a cada visita, em `<Suspense>` | Mudam com o relógio |
| Criar pedido | Server Action, que chama uma função no Postgres | O preço definitivo fica fora do alcance do navegador |
| Status do pedido com a página aberta | `/pedido/[id]/agora` e `/admin/pedidos/lista` | Rotas, e não ações: sem rede, a tela guarda o que tinha, e uma consulta presa não trava os botões |
| Envio que ficou sem resposta | `/checkout/enviado` | Acha o pedido pela chave guardada no aparelho, mesmo com a loja fechada ([decisão 35](decisoes.md)) |
| Alterações do painel | Server Action com a sessão do administrador | A ação confere a permissão e o banco confere de novo |
| Sessão e redirecionamento | `proxy.ts` | Renova a sessão e manda para o login. É conforto, não é a trava |

## 3. Pastas

O número indica a fase em que a pasta ganha conteúdo. Pastas vazias não são criadas antes.

```text
app/
  ícones, estilos globais e tela de erro geral                   1
  robots.ts  sitemap.ts                                            2
  (store)/            loja, com layout e tema próprios             1
    page.tsx          início                                       1 → 2
    cardapio/  produto/[slug]/  carrinho/  checkout/               2
    checkout/enviado/ acha o pedido de um envio sem resposta        4
    pedido/[id]/      confirmação e acompanhamento                 4
    privacidade/      política de privacidade                      7
    pedido-exemplo/   a mesma página, só em desenvolvimento        4
    identidade/       quadro da identidade, só em desenvolvimento  1
  admin/              painel, com layout e tema próprios           3
    login/                                                         3
    (painel)/         rotas com a guarda de administrador          3 a 6
  api/catalogo/       o cardápio em JSON, para o carrinho          2
    agora/            o mesmo, lido do banco na hora               3
  painel-exemplo/     o painel com dados inventados, idem          4
components/
  brand/              símbolo, logotipo, tacho                     1
  animations/         fundo de cena, explosão do banner, voo, cortina  1 → 7
  store/              uma pasta por parte da loja                  1 → 2
  ui/                 base do shadcn/ui e campos de formulário     1 → 2
  admin/              entrada e telas do painel                    3 a 6
config/               marca, menu, etiquetas do cache, cabeçalhos  1 → 7
hooks/                o que a tela precisa saber do navegador      2
lib/
  calculations/       dinheiro, totais, horário, entrega           1 → 6
  scenes/             paletas das cenas                            1
  showcase/           fila de cliques e vagas do banner            2
  opening/            abertura sem banner: atos, cortina e fogo    7
  catalog/            busca, filtro, preço e escolha de opções     2
  cart/               regras do carrinho e gravação no aparelho    2
  checkout/           troco, endereço e o que impede de finalizar  2
  restaurant/         horário e entrega em palavras                2
  brand/              nome e logotipo que cabem no lugar           5
  orders/             etapas, listas, avisos e acompanhamento      4
  panel/              regras das telas do painel                   5 → 6
  photos/             reduzir e enviar fotos                       5
  pix/                código e chave Pix                           4
  validations/        esquemas Zod usados no formulário e no servidor   2
  share-image/        imagem de compartilhamento de cada prato     3
  supabase/           conexões: pública, com sessão e secreta      3
  utils/              peças pequenas, como o gerador de CSV            1 → 6
services/             única camada que fala com o banco            2 → 6
  source.ts           escolhe entre banco e demonstração           3
  db/                 lê o banco e converte para os tipos da loja  3
  auth.ts  rate-limit.ts  entrada do painel e limite de tentativas 3
  demo/               cardápio de exemplo, para quando não há banco 2 → 7
types/                tipos do domínio; tipos gerados do banco     1 → 3
supabase/             migrations, demonstração e provas em SQL     3
tests/db/             provas do banco pela API                     3
tests/e2e/            testes de ponta a ponta, em navegadores      7
scripts/              banco, administrador, chave e ponta a ponta  3 → 7
.github/workflows/    checagens a cada envio                       7
playwright.config.ts  navegadores e tamanhos de tela dos testes    7
proxy.ts              renova a sessão do painel                    3
docs/
```

Três regras de dependência:

1. Regra de negócio em `lib` é só conta: recebe dados e devolve resultado. Não lê banco, relógio nem ambiente, por isso é testável em milissegundos. O navegador fica em `hooks`, nos componentes e em poucos arquivos de apoio, como `lib/cart/browser-cart.ts`.
2. Só `services` lê e grava no banco. As telas não sabem se o cardápio veio do exemplo ou do Supabase.
3. Arquivos que falam com o banco importam `server-only`: usá-los no navegador quebra o build. A chave secreta só é lida por `getSecretKey`, em `lib/supabase/secret.ts`, e `npm run check:bundle` prova que ela não sai no build.

## 4. Banco de dados

UUID em tudo, dinheiro em centavos inteiros, datas com fuso (`timestamptz`). As colunas, uma a uma, estão no [plano da Fase 3](fase-3.md#3-tabelas).

```mermaid
erDiagram
    categories ||--o{ products : "agrupa"
    products ||--o{ product_option_group_links : "oferece"
    product_option_groups ||--o{ product_option_group_links : "é usado em"
    product_option_groups ||--|{ product_options : "contém"
    products ||--o{ combo_items : "combo reúne"
    products |o--o{ featured_slides : "aparece em"
    categories |o--o{ featured_slides : "aparece em"
    customers ||--o{ customer_addresses : "tem"
    customers |o--o{ orders : "faz"
    delivery_zones |o--o{ orders : "define a taxa"
    orders ||--|{ order_items : "contém"
    order_items ||--o{ order_item_options : "detalha"
    products |o--o{ order_items : "originou"
```

A tabela `expenses`, das despesas, não se liga a nenhuma outra: guarda nome, categoria, valor, dia e descrição ([contrato](fase-6.md#tabela-expenses)). Além das 14 tabelas pedidas, entram quatro:

| Tabela | Motivo |
| --- | --- |
| `product_option_group_links` | Um grupo "Adicionais" serve a vários produtos; mudar o preço do bacon muda em todos |
| `combo_items` | Diz quais produtos e quantidades formam o combo |
| `business_hours` | Vários turnos por dia, inclusive os que passam da meia-noite |
| `rate_limits` | Contagem de tentativas por visitante |

Campos que merecem explicação:

| Tabela | Campos |
| --- | --- |
| `products` | `kind` (simples ou combo), `price_cents`, `promo_price_cents` com início e fim opcionais, `is_active` (aparece?), `is_available` (dá para pedir?), `is_featured`, `is_best_seller`, `badge` |
| `product_option_groups` | `kind` (tamanho, adicional ou retirar ingrediente), `min_select`, `max_select` |
| `product_options` | Acréscimo ao preço, `max_quantity` e imagem opcional: o ingrediente que cai no prato quando a escolha muda |
| `orders` | `number` sequencial para as pessoas, `public_token` para o link, cópia de cliente e endereço, `subtotal_cents`, `discount_cents`, `delivery_fee_cents`, `total_cents`, `status`, `payment_status`, `change_for_cents`, `scheduled_for`, `idempotency_key`, horário de cada etapa, `personal_data_erased_at` (quando os dados do cliente foram apagados) |
| `order_items` | Nome, preço unitário, desconto e observação **da época**. O vínculo com o produto vira nulo se ele for excluído |
| `delivery_zones` | Lista de bairros, faixas de CEP, taxa própria opcional, prazo, mínimo opcional |
| `restaurant_settings` | Linha única: dados do restaurante, faixas de CEP da cidade, taxa padrão, pedido mínimo, modo (pelo horário, aberto, fechado), retirada, agendamento, Pix |
| `featured_slides` | Produto ou categoria de destino, textos, cena, imagem, migalhas e lista de ingredientes, do mais importante ao menos. Quem escolhe o lugar de cada um é o banner ([decisão 18](decisoes.md)); o slide só ajusta tamanho e giro, se precisar |

Índices: pedidos por status e data, por data de conclusão, por data de cancelamento e por link; itens por pedido; produtos por categoria e ordem; clientes por telefone; despesas por data.

## 5. Como um pedido nasce

```mermaid
sequenceDiagram
    participant C as Navegador do cliente
    participant S as Server Action
    participant P as Postgres
    participant D as Painel do dono
    C->>S: produtos, quantidades, opções, endereço, pagamento, total visto, chave única
    S->>S: Zod confere o formato
    S->>P: limite de tentativas
    S->>P: create_order
    P->>P: relê preços, opções, disponibilidade, horário, região e mínimo
    P->>P: calcula e grava tudo em uma transação
    alt total diferente do que o cliente viu
        P-->>S: novo valor, nada gravado
        S-->>C: mostra o valor atualizado e pede confirmação
    else tudo certo
        P-->>S: número e link secreto
        P-->>D: aviso de pedido novo
        S-->>C: página de confirmação
    end
```

- O navegador envia o **que** quer comprar, nunca **quanto custa**. O "total visto" serve só para comparar; jamais é gravado.
- `create_order` só pode ser executada com a chave secreta do servidor. Quem chamar a API pública do banco recebe erro de permissão.
- A chave única nasce com o checkout. Se a internet cair e o cliente tentar de novo, volta o mesmo pedido. Ela vence 4 horas depois do último envio ou, no pedido marcado, 4 horas depois do horário marcado ([decisão 35](decisoes.md)).
- Do carrinho só sai o que foi no pedido: o que entrou por outra aba fica.
- Pix nasce com pagamento **pendente**. Só o administrador marca como recebido.
- **Horário marcado** cai sempre dentro de um turno, mesmo com a loja em "sempre aberto", e até o limite de dias. A tela oferece de meia em meia hora, a partir do tempo de preparo ou entrega; o banco exige só que esteja no futuro e no turno ([decisão 34](decisoes.md)).

### Status

```mermaid
stateDiagram-v2
    state "Aguardando confirmação" as pending
    state "Confirmado" as confirmed
    state "Em preparação" as preparing
    state "Pronto para retirada" as ready
    state "Saiu para entrega" as out
    state "Concluído" as completed
    state "Cancelado" as cancelled
    [*] --> pending
    pending --> confirmed
    confirmed --> preparing
    preparing --> ready : retirada
    preparing --> out : entrega
    ready --> completed
    out --> completed
    completed --> [*]
    pending --> cancelled
    confirmed --> cancelled
    preparing --> cancelled
    ready --> cancelled
    out --> cancelled
    completed --> cancelled : reembolso
```

O caminho depende do tipo: retirada nunca "sai para entrega". O administrador pode voltar uma etapa, para corrigir clique errado. Cancelar um concluído tira a venda do dia da conclusão; reabri-lo a devolve à mesma data ([decisão 47](decisoes.md)). A mudança informa o status de onde partiu; se outro aparelho já mudou o pedido, ela é recusada e a tela se atualiza.

## 6. Dinheiro

Tudo em centavos inteiros: R$ 32,90 é `3290`. Não há conta com vírgula em lugar nenhum.

**No pedido**

```text
subtotal  = (preço normal + opções) × quantidade, somado item a item
desconto  = (preço normal − preço promocional) × quantidade
total     = subtotal − desconto + taxa de entrega
```

Exemplo: 2 lanches de R$ 30,00 em promoção por R$ 25,00, cada um com bacon de R$ 5,00, entrega de R$ 8,00. Subtotal R$ 70,00, desconto R$ 10,00, taxa R$ 8,00, total **R$ 68,00**.

**No financeiro**, só com pedidos concluídos, pela data de conclusão, com o pagamento marcado ou não ([decisão 38](decisoes.md)). O cancelado só é contado, pela data do cancelamento, e a despesa entra pelo dia do gasto:

| Indicador | Conta | No exemplo |
| --- | --- | --- |
| Faturamento bruto | soma dos subtotais | R$ 70,00 |
| Descontos | soma dos descontos | R$ 10,00 |
| Receita de vendas | bruto − descontos | R$ 60,00 |
| Taxas de entrega | soma das taxas | R$ 8,00 |
| Vendas concluídas | quantidade de pedidos concluídos | 1 |
| Pedidos cancelados | quantidade; não entram em nenhum valor | 0 |
| Ticket médio | receita de vendas ÷ vendas concluídas; sem venda, não há | R$ 60,00 |
| Despesas | soma do que foi lançado, supondo R$ 40,00 | R$ 40,00 |
| Resultado operacional estimado | receita + taxas − despesas | R$ 28,00 |

O banco soma, em `financial_summary`, e `lib/calculations/finance.ts` tira das somas a receita, o ticket, o resultado e a comparação. Nenhuma tela refaz conta. Os mesmos casos rodam no SQL e no TypeScript, e o teste falha se divergirem.

Os arquivos para o Excel saem de `/admin/financeiro/exportar`, com o período inteiro, lidos e enviados aos poucos ([decisão 40](decisoes.md)). O formato está no [contrato](fase-6.md#csv).

Os servidores da Vercel usam o fuso UTC. Por isso todo corte por dia usa o fuso do restaurante (`America/Sao_Paulo`, configurável); sem isso, as vendas depois das 21h cairiam no dia seguinte.

## 7. Entrega e horário

**Região.** Nesta ordem:

1. CEP com 8 dígitos? Senão, pede correção.
2. Alguma região ativa tem esse CEP? Vale a de faixa mais estreita, mesmo que o CEP seja da cidade vizinha: o dono pode querer atender uma rua do outro lado do limite.
3. O CEP está na faixa da cidade? Senão, não atendemos. É isto que impede o "Centro" de outra cidade de passar.
4. Alguma região ativa tem esse bairro? A comparação ignora acento, maiúscula, pontuação e abreviação no começo do nome: "Jd. São José" é "Jardim Sao Jose".
5. Nenhuma: não atendemos, e a loja oferece retirada se estiver ligada.

A taxa é a da região; se ela não tiver, vale a taxa padrão. O mesmo vale para o pedido mínimo. Nada depende do IP do cliente.

**Horário.** Cada dia tem quantos turnos precisar. Turno que termina antes de começar atravessa a meia-noite. Por cima do horário há um botão com três posições: automático, sempre aberto e fechado. Fechado sempre vence.

## 8. Segurança

Cada operação passa por três travas independentes: validação na Server Action, permissão na Server Action e RLS no banco. Uma falha em uma delas não abre o sistema. Pedidos só mudam por função: ninguém escreve nas tabelas deles pela API, nem com a chave secreta.

| Tabelas | Visitante | Administrador | Servidor com chave secreta |
| --- | --- | --- | --- |
| Categorias, produtos, opções, combos, slides | Lê o que está ativo | Lê e altera | |
| Regiões, horários, configurações | Lê só as colunas públicas | Lê e altera | |
| Pedidos, itens, clientes, endereços | **Nada** | Lê; muda status e apaga os dados de um cliente só por função | Cria por `create_order` |
| Despesas | **Nada** | Lê e altera | |
| Perfis | **Nada** | Lê o próprio | Cria, lê e muda; não apaga |
| Limite de tentativas | **Nada** | **Nada** | Usa |
| Arquivos do Storage | Abre pelo endereço, não lista | Lista, envia e apaga; só webp, avif, jpeg e png, até 10 MiB | |

- **Administrador** é quem tem `role = 'admin'` em `profiles`, e não quem apenas conseguiu entrar. O cadastro público fica desligado no Supabase.
- **Entrada no painel**: e-mail errado, senha errada e conta sem papel recebem a mesma resposta, que nunca sai antes de 500 ms. O navegador só recebe a sessão depois de o papel ser conferido, e o papel é lido do banco de novo a cada página e a cada ação, por `requireAdmin()`. Quem perde o papel sai no clique seguinte. Se o banco não responde, nada é mostrado nem mudado, mas a pessoa não é mandada para a entrada: a tela aberta fica e tenta de novo.
- **Tirar o papel de alguém**: não há comando. No painel do Supabase, abra a tabela `profiles` e mude `role` para `none`.
- **Sessão copiada**: "Sair" encerra a sessão, mas um cookie copiado antes disso vale até vencer, em no máximo 1 hora.
- **Promoção agendada**: quem souber consultar a API do banco vê o preço antes de ela começar. A loja só o mostra na data.
- **Pedido do cliente**: a página abre pelo código secreto do link, com 122 bits aleatórios. Ela mostra itens, valores e status, sem telefone nem endereço completo, porque links são repassados.
- **Apagar os dados de um cliente**: `erase_customer`, só para o administrador, na ficha do cliente. Some o cadastro com os endereços, e os pedidos perdem nome, telefone, endereço, referência e observações; ficam número, itens, valores, datas e região. Pedido em andamento impede. Nos tipos, `customerName` nulo quer dizer "dados apagados", e a tela escreve "Cliente apagado" ([decisão 45](decisoes.md#45-apagar-os-dados-de-um-cliente-não-apaga-os-pedidos)).
- **Política de privacidade**, em `/privacidade`: diz só o que o sistema faz. Mudou o que a loja coleta, guarda, mostra ou manda a outra empresa? Mude `components/store/privacy/privacy-policy.tsx` na mesma entrega. É rascunho enquanto `config/privacy.ts` não tiver o dia da aprovação.
- **Endereço** não é guardado no aparelho do cliente: ali ficam só o carrinho, o CEP e o código do envio. O sistema nunca devolve um endereço a quem digita um telefone: qualquer um descobriria onde o outro mora.
- **Limite de tentativas** por IP, a cada 15 minutos: 10 na entrada do painel e 20 no envio de pedidos. O IP é o último de `x-forwarded-for`, o que a Vercel escreve, e é guardado como resumo feito com a chave secreta, nunca em texto.
- **Limite das rotas que só leem**: uma regra no firewall da Vercel, criada na publicação ([decisão 42](decisoes.md#42-as-rotas-que-só-leem-têm-o-limite-no-firewall)). Ação *Rate Limit*, janela fixa de 60 segundos, 600 chamadas, chave *IP*, resposta 429. Condições, ligadas por OU: *Request Path* começa com `/api/catalogo`; *Request Path* combina com `^/pedido/[^/]+/agora$`; *Request Path* igual a `/checkout/enviado`.
- **Cabeçalhos de toda resposta**, em `config/security-headers.ts`: nenhum site abre a loja dentro dele, o navegador não adivinha o tipo do arquivo, câmera, microfone e localização ficam desligados, e outro site só fica sabendo que a visita veio da loja. A partir da página do pedido, nem isso. A CSP só deixa carregar da própria loja e do banco dela ([decisão 43](decisoes.md#43-a-política-de-conteúdo-aceita-os-scripts-da-própria-página)). O HTTPS obrigatório é a Vercel que põe.
- **O que se chama de fora**: seis entradas públicas e as do painel. `app/public-entries.test.ts` falha se surgir outra sem revisão, e `tests/db/painel-trancado.test.ts` ataca todas as do painel.
- **Texto do cliente** (nome, observação) é sempre exibido como texto, nunca como HTML. No CSV, células que começam com `=`, `+`, `-` ou `@` são neutralizadas, porque o Excel as executaria como fórmula.

Variáveis de ambiente, com modelo em `.env.example`:

| Variável | Vai ao navegador? |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Sim. Vazia na Vercel, vale o endereço de produção do projeto |
| `NEXT_PUBLIC_SUPABASE_URL` | Sim |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sim. Só alcança o que a RLS libera |
| `SUPABASE_SECRET_KEY` | **Nunca.** Passa por cima da RLS. Precisa existir também no build, porque a tela de entrada já sai pronta dele |

Na Vercel, as quatro ficam só em *Production*: endereço de teste não usa o banco de verdade ([decisão 44](decisoes.md#44-o-endereço-de-teste-nunca-usa-o-banco-de-verdade)). O passo a passo está em [publicacao.md](publicacao.md).

A chave secreta é a sucessora da antiga `service_role`, que o Supabase [aposenta no início de 2027](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys).

## 9. Cache e tempo real

As páginas da loja são geradas uma vez e servidas prontas. Cada leitura do banco leva uma etiqueta: `catalogo`, `vitrine`, `configuracoes` ou `entrega`. A cópia vale até a próxima virada de promoção, entre 1 minuto e 1 hora: mudança feita direto no banco aparece sozinha nesse prazo. Pedido recusado por loja fechada ou por horário descarta a cópia das configurações na hora. Salvar no painel descarta a etiqueta do que mudou (`updateTag`), e a próxima visita já vê a mudança. Com o banco fora do ar, a última versão boa continua servida.

| Tela | Como fica atualizada |
| --- | --- |
| Painel de pedidos | Canal `painel`, que só administrador escuta, com um token de curta duração; consulta a cada 30 s como reserva |
| Página do pedido | Canal `pedido:<código do link>`; consulta a cada 30 s como reserva. Aba escondida não consulta |

Nos dois, o sinal diz só "mudou", e a tela busca o resto no servidor. Se alguém interceptar, não aprende nada. Falha no sinal nunca impede o pedido de ser gravado.

## 10. Animação e desempenho

O banner lê dados, não código: cada slide é uma linha em `featured_slides`, com cena, imagem e ingredientes. Um slide novo não exige programação.

| Ferramenta | Usada em | Nunca em |
| --- | --- | --- |
| GSAP | Sequência do banner, voo até o carrinho, salto do ingrediente | Botões, cards, diálogos |
| Motion (o antigo Framer Motion) | Itens do carrinho, que entram, saem e mudam de lugar | Elementos que o GSAP move |
| CSS | Gaveta, barras, vapor, flutuação, entrada ao rolar, estados de toque | Sequências coordenadas |

Orçamento e medida do fim da Fase 2, na versão de produção, com celular simulado (1,6 Mbps, processador quatro vezes mais lento). Em aparelho de verdade, ainda não foi medido.

| Medida | Limite | Medido |
| --- | --- | --- |
| Maior elemento visível (LCP) | 2,5 s | 1,7 a 2,2 s no início com banner; sem banner, 2,1 s o hambúrguer e 2,5 s a luz do fogo; 0,8 a 1,5 s nas outras páginas |
| Resposta ao toque (INP) | 200 ms | Até 200 ms; só a primeira troca do banner passa, com 220 a 290 ms |
| Salto de layout (CLS) | 0,1 | 0; no checkout aberto direto com a loja fechada, 0,09, quando o aviso entra |
| JavaScript inicial da página de início | 180 KB comprimido | 188 KB (170 KB no fim da Fase 2): acima do limite |
| Ingredientes animados ao mesmo tempo | 12 no computador, 7 no celular | O mesmo |

Na primeira troca do banner, o botão já cede ao dedo antes de a cena andar. As seguintes ficam entre 120 e 160 ms.

Para medir com o navegador sem janela, abra-o maior que a tela simulada (`--window-size`). O que fica fora da janela não conta como desenhado, e um toque na barra de baixo parece levar segundos.

O limite de JavaScript é o da página inicial, por onde quase todos entram. Ela mesma passou dele nas fases seguintes (185 KB), e a abertura sem banner somou 3 KB: falta emagrecer. Carrinho (223 KB) e checkout (216 KB) passam de propósito: trazem a animação da lista, o formulário e a validação.

Regras que garantem isso:

- Animar só `transform` e `opacity`.
- O primeiro slide vem pronto do servidor, e os vizinhos carregam depois. Dos 188 KB, uns 128 são do Next.js e do React; por isso GSAP, gaveta do carrinho e fogo da abertura só carregam depois da primeira pintura.
- A cena para quando sai da tela ou a aba fica oculta. Com movimento reduzido, a troca é direta.
- Nada de `html:has(...)` no CSS: ele refaz o estilo da página inteira a cada elemento que entra ou sai. Somava 0,8 s de trabalho na abertura do início, no celular simulado.

## 11. Quando algo falha

| Falha | O que o cliente ou o dono vê |
| --- | --- |
| Toque antes de a página ficar pronta | No produto e na busca do cardápio, vale ([decisão 46](decisoes.md#46-o-toque-dado-antes-da-hora-vale)). No botão "+" dos cards, não acontece nada: é preciso tocar de novo |
| Banco fora do ar | O cardápio continua no ar. Finalizar mostra o aviso e o telefone do restaurante; o carrinho fica guardado |
| Banco fora do ar com o painel aberto | A tela fica como está, avisa e se acerta sozinha quando ele volta |
| Banco fora do ar ao publicar | A publicação nova falha, e a que está no ar continua |
| Banco fora do ar ao entrar no painel | A tela diz que não foi possível entrar agora, sem culpar a senha |
| Tempo real cai | A consulta periódica continua e um selo avisa "atualizando a cada 30 segundos" |
| Internet cai ao finalizar | Tentar de novo não duplica o pedido. Se ele já tinha entrado, a pessoa é levada até ele |
| O horário marcado vence com o checkout aberto | A tela avisa e pede outro; o resto do formulário fica |
| Resposta perdida ao salvar no painel | O digitado fica, e a tela não afirma que falhou. Ao criar, manda conferir a lista antes de repetir |
| Dois administradores editam o mesmo cadastro | Vale a última gravação, inteira |
| Produto sem foto | Entra o tacho ilustrado |
| Foto não baixa | Ela some, sem ícone quebrado; ficam a cor da cena, o nome e o preço |
| JavaScript desligado | O primeiro slide e o cardápio aparecem. Uma faixa avisa que montar o pedido precisa dele |
| Dois administradores mexem no mesmo pedido | O segundo recebe o status atual em vez de pular uma etapa |

## 12. Testes

| Nível | Ferramenta | O que cobre |
| --- | --- | --- |
| Regras de negócio | Vitest | Dinheiro, totais, horário, região, status, financeiro, contraste das cenas |
| Banco, em SQL | pgTAP no Supabase local, em `supabase/tests` | Tabelas, RLS, `create_order`, troca de status e agendamento |
| Banco, pela API | Vitest, em `tests/db` | Visitante, conta comum e ex-administrador tentam ler pedidos, mudar preços, virar administrador, criar conta, enviar foto e usar cada ação, rota e página do painel. Também o pedido do checkout ao painel, o tempo real e a igualdade entre a conta do SQL e a do TypeScript |
| Chave secreta | `npm run check:bundle` | Um build com um marcador no lugar da chave, e a busca dele em tudo o que saiu |
| Fluxos | `npm run e2e`: Playwright nos motores do Chrome, do Firefox e do Safari, em 360 px e em computador | Cadastrar, comprar, acompanhar, concluir e ver no financeiro; as recusas; a virada da meia-noite e a renovação do acesso; os detalhes que só um navegador mede |
| Desempenho e acessibilidade | À mão, no navegador | Orçamento acima, teclado, contraste forçado. Têm teste próprio as cores das cenas, a letra em 200% e alguns casos de foco |

A cada envio ao GitHub, `.github/workflows/checagens.yml` roda testes, tipos, lint e build, sem banco e sem chave. As provas que precisam do banco ficam no computador.

`npm run db:test` roda as duas provas do banco local. Precisa do banco só para ele: pedido ou despesa criado ao mesmo tempo muda as somas que ele confere. `npm run db:test:remoto` roda, no banco do `.env.local`, só as que não gravam nada mesmo se uma tranca estiver aberta: é a prova que serve para o banco de verdade.

`npm run e2e` faz um build à parte, abre a loja na porta 3280, roda os testes de `tests/e2e` e devolve o banco como estava. Só aceita o banco deste computador, e precisa dele só para si. Na primeira vez, ou quando o Playwright mudar de versão, baixe os navegadores com `npx playwright install chromium firefox webkit`. O que vem depois de `--` segue para o Playwright:

- `npm run e2e -- --project=chromium-360`: um motor e um tamanho só. Os projetos são `chromium`, `firefox` e `webkit`, cada um com `-360` e `-computador`.
- `npm run e2e -- tests/e2e/recusas.spec.ts`: um arquivo só.
- `npm run e2e -- --mesmo-build`: guarda o build e o usa na próxima vez. Só serve enquanto o código da loja não mudar.
- `npm run e2e -- --uma-hora`: inclui a prova que espera 1 hora de verdade com o painel aberto.

Interrompido no meio, o comando seguinte limpa o que sobrou e volta as configurações. O WebKit do Playwright é o motor do Safari, mas não é o Safari de um iPhone: teclado, barra de endereço e gestos se conferem no aparelho. Duas coisas mudam só para ele nos testes: o cookie da entrada vai sem a marca `Secure`, que ele recusa em `http://localhost`, e a letra em 200% é a da página, não a do navegador, então ali a largura da página do produto não é medida.

Se o Firefox não abrir e o Windows falar em "configuração lado a lado", os navegadores foram baixados por um aplicativo que guarda o `AppData` numa cópia dele. Baixe-os por um terminal comum.

Dois arquivos são gerados e conferidos por teste. Mudou a demonstração: `npx vitest run services/demo/seed.test.ts -u` refaz o `supabase/seed.sql`. Mudou o tacho, o símbolo ou a fonte: `npx vitest run lib/share-image/art.test.ts -u` refaz a arte da imagem de compartilhamento.

A conta do carrinho existe em dois lugares: TypeScript, para mostrar na hora, e SQL, que é a que vale. O teste de igualdade roda os mesmos casos nas duas.

## 13. Limites conhecidos

O que o sistema não faz, ou faz só até certo ponto. Os que afetam quem usa o painel estão também no [guia](guia-do-painel.md#12-o-que-o-sistema-não-faz).

**Ainda sem prova.** Ficam para a [publicação](fase-7.md#6-publicação-com-o-dono): o fluxo inteiro em Android e iPhone, o aparelho da cozinha com som, leitor de tela, a imagem no WhatsApp, um arquivo grande do financeiro e o domínio.

**Entrada e dados**

- Não há recuperação de senha: quem cuida do sistema troca com `npm run criar-admin`. Também não há comando para tirar o papel de administrador, nem para encerrar na hora uma sessão copiada ([seção 8](#8-segurança)).
- O Supabase limita as entradas por IP, e na Vercel todas saem pelos IPs dela. Um ataque à tela de entrada pode fazer o dono ver "Muitas tentativas" sem ter errado.
- O preço de uma promoção agendada é visível para quem consulta a API do banco.
- Foto enviada e não salva fica solta no Storage. Nada a apaga.
- O plano gratuito do Supabase pausa o banco parado e não faz cópia. Nenhum plano copia as fotos ([guia da publicação](publicacao.md#11-cópia-do-banco)).

**Loja e pedidos**

- Um restaurante, com um endereço. Não há cupom: desconto é preço promocional ([decisão 9](decisoes.md#9-desconto-é-preço-promocional)).
- O Pix é confirmado por uma pessoa, e o sistema não devolve dinheiro.
- O aviso de pedido novo depende do painel aberto. Não há notificação com ele fechado.
- O número do pedido pode pular. É só um nome para as pessoas, não uma contagem.

**Painel**

- Ao criar um cadastro, se a resposta se perde, a tela manda conferir a lista, mas não impede de criar de novo.
- Se a queda for entre o servidor e o banco, a tela diz "Não deu para salvar", e pode ter gravado. O conserto é em `services/panel-save.ts`.
- Com dois administradores no mesmo cadastro, vale a última gravação.
- O financeiro vai até um ano por vez e não tem conta a pagar, despesa repetida, foto de nota nem controle de caixa. O arquivo do resumo não diz com que datas comparou.

## 14. Especialidades usadas

As dez skills citadas no pedido estão instaladas neste ambiente. Nenhuma skill de UI/UX ou de motion para web está; as disponíveis de animação são para vídeo.

| Fase | Skills |
| --- | --- |
| 1 | Architecture Designer, Next.js Developer |
| 2 | React Expert, TypeScript Pro |
| 3 | SQL Pro, Postgres Pro, Security Reviewer |
| 4 | API Designer, Next.js Developer |
| 5 e 6 | React Expert, SQL Pro |
| 7 | Playwright Expert, Security Reviewer, DevOps Engineer |
