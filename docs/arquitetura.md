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
| Aberto ou fechado, status do pedido | Servidor, a cada visita, em `<Suspense>` | Mudam com o relógio |
| Criar pedido | Server Action, que chama uma função no Postgres | O preço definitivo fica fora do alcance do navegador |
| Alterações do painel | Server Action com a sessão do administrador | A ação confere a permissão e o banco confere de novo |
| Sessão e redirecionamento | `proxy.ts` | Renova a sessão e manda para o login. É conforto, não é a trava |

## 3. Pastas

O número indica a fase em que a pasta ganha conteúdo. Pastas vazias não são criadas antes.

```text
app/
  ícones, estilos globais e tela de erro geral                   1
  (store)/            loja, com layout e tema próprios             1
    page.tsx          início                                       1 → 2
    cardapio/  produto/[slug]/  carrinho/  checkout/               2
    pedido/[id]/      confirmação e acompanhamento                 4
    identidade/       quadro da identidade, só em desenvolvimento  1
  admin/              painel, com layout e tema próprios           3
    login/                                                         3
    (painel)/         rotas com a guarda de administrador          4 a 6
  api/webhooks/       reservado para pagamento automático          futuro
components/
  brand/              símbolo, logotipo, tacho                     1
  animations/         fundo de cena; explosão do banner            1 → 2
  store/                                                           1 → 2
  ui/                 base do shadcn/ui                            1
  forms/                                                           2
  admin/  charts/                                                  4 a 6
config/               marca, fontes e endereço do site             1
lib/
  calculations/       dinheiro, totais, horário, entrega           1 → 6
  scenes/             paletas das cenas                            1
  utils/                                                           1
  validations/        esquemas Zod usados no formulário e no servidor   2
  supabase/           clientes: navegador, servidor, público, secreto   3
services/             única camada que fala com o banco            2 → 6
hooks/                                                             2
types/                tipos do domínio; tipos gerados do banco     1 → 3
supabase/migrations/                                               3
docs/
```

Três regras de dependência:

1. `lib/calculations` é só conta: recebe dados e devolve resultado. Não lê banco, relógio nem ambiente, por isso é testável em milissegundos.
2. Só `services` fala com o Supabase. Trocar o cardápio de demonstração pelo banco, na Fase 3, muda essa camada e mais nada.
3. Arquivos com chave secreta importam `server-only`: usá-los no navegador quebra o build.

## 4. Banco de dados

UUID em tudo, dinheiro em centavos inteiros, datas com fuso (`timestamptz`).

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

Além das 14 tabelas pedidas, entram quatro:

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
| `orders` | `number` sequencial para as pessoas, `public_token` para o link, cópia de cliente e endereço, `subtotal_cents`, `discount_cents`, `delivery_fee_cents`, `total_cents`, `status`, `payment_status`, `change_for_cents`, `scheduled_for`, `idempotency_key`, horário de cada etapa |
| `order_items` | Nome, preço unitário, desconto e observação **da época**. O vínculo com o produto vira nulo se ele for excluído |
| `delivery_zones` | Lista de bairros, faixas de CEP, taxa própria opcional, prazo, mínimo opcional |
| `restaurant_settings` | Linha única: dados do restaurante, faixas de CEP da cidade, taxa padrão, pedido mínimo, modo (pelo horário, aberto, fechado), retirada, agendamento, Pix |
| `featured_slides` | Produto ou categoria de destino, textos, cena, imagem e lista de ingredientes com posição, escala, rotação e profundidade |

Índices: pedidos por status e data, por data de conclusão e por link; itens por pedido; produtos por categoria e ordem; clientes por telefone; despesas por data.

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
- A chave única nasce com o checkout. Se a internet cair e o cliente tentar de novo, volta o mesmo pedido.
- Pix nasce com pagamento **pendente**. Só o administrador marca como recebido.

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
```

O caminho depende do tipo: retirada nunca "sai para entrega". O administrador pode voltar uma etapa, para corrigir clique errado. A mudança informa o status de onde partiu; se outro aparelho já mudou o pedido, ela é recusada e a tela se atualiza.

## 6. Dinheiro

Tudo em centavos inteiros: R$ 32,90 é `3290`. Não há conta com vírgula em lugar nenhum.

**No pedido**

```text
subtotal  = (preço normal + opções) × quantidade, somado item a item
desconto  = (preço normal − preço promocional) × quantidade
total     = subtotal − desconto + taxa de entrega
```

Exemplo: 2 lanches de R$ 30,00 em promoção por R$ 25,00, cada um com bacon de R$ 5,00, entrega de R$ 8,00. Subtotal R$ 70,00, desconto R$ 10,00, taxa R$ 8,00, total **R$ 68,00**.

**No financeiro**, só com pedidos concluídos, pela data de conclusão:

| Indicador | Conta | No exemplo |
| --- | --- | --- |
| Faturamento bruto | soma dos subtotais | R$ 70,00 |
| Descontos | soma dos descontos | R$ 10,00 |
| Receita de vendas | bruto − descontos | R$ 60,00 |
| Taxas de entrega | soma das taxas | R$ 8,00 |
| Ticket médio | receita de vendas ÷ vendas concluídas | R$ 60,00 |
| Resultado operacional estimado | receita + taxas − despesas | R$ 68,00 − despesas |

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

Cada operação passa por três travas independentes: validação na Server Action, permissão na Server Action e RLS no banco. Uma falha em uma delas não abre o sistema.

| Tabelas | Visitante | Administrador | Servidor com chave secreta |
| --- | --- | --- | --- |
| Categorias, produtos, opções, combos, slides | Lê o que está ativo | Lê e altera | |
| Regiões, horários, configurações | Lê só as colunas públicas | Lê e altera | |
| Pedidos, itens, clientes, endereços | **Nada** | Lê; muda status só por função | Cria por `create_order` |
| Despesas | **Nada** | Lê e altera | |
| Perfis | **Nada** | Lê o próprio | Cria |
| Limite de tentativas | **Nada** | **Nada** | Usa |
| Arquivos do Storage | Lê | Envia e apaga | |

- **Administrador** é quem tem `role = 'admin'` em `profiles`, e não quem apenas conseguiu entrar. O cadastro público fica desligado no Supabase.
- **Pedido do cliente**: a página abre pelo código secreto do link, com 122 bits aleatórios. Ela mostra itens, valores e status, sem telefone nem endereço completo, porque links são repassados.
- **Endereço salvo** fica só no aparelho do cliente. O sistema nunca devolve um endereço a quem digita um telefone: qualquer um descobriria onde o outro mora.
- **Limite de tentativas** no envio do pedido, no login e na consulta de região. O IP é guardado como resumo irreversível, nunca em texto.
- **Texto do cliente** (nome, observação) é sempre exibido como texto, nunca como HTML. No CSV, células que começam com `=`, `+`, `-` ou `@` são neutralizadas, porque o Excel as executaria como fórmula.

Variáveis de ambiente, com modelo em `.env.example`:

| Variável | Vai ao navegador? |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Sim |
| `NEXT_PUBLIC_SUPABASE_URL` | Sim |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sim. Só alcança o que a RLS libera |
| `SUPABASE_SECRET_KEY` | **Nunca.** Passa por cima da RLS |

A chave secreta é a sucessora da antiga `service_role`, que o Supabase [aposenta no início de 2027](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys).

## 9. Cache e tempo real

As páginas da loja são geradas uma vez e servidas prontas. Cada leitura do banco leva uma etiqueta: `catalogo`, `vitrine`, `configuracoes` ou `entrega`. Quando o dono salva um produto, a ação chama `updateTag('catalogo')`, e a próxima visita já vê a mudança. Não há espera nem botão de "limpar cache".

| Tela | Como fica atualizada |
| --- | --- |
| Painel de pedidos | Realtime do Supabase sob a permissão do administrador, com consulta a cada 30 s como reserva |
| Página do pedido | Recebe só um sinal de "mudou" e busca o status no servidor; consulta a cada 30 s como reserva |

O sinal enviado ao cliente não carrega dado nenhum. Se alguém interceptar, não aprende nada.

## 10. Animação e desempenho

O banner lê dados, não código: cada slide é uma linha em `featured_slides`, com cena, imagem e ingredientes. Um slide novo não exige programação.

| Ferramenta | Usada em | Nunca em |
| --- | --- | --- |
| GSAP | Sequência do banner e voo até o carrinho | Botões, cards, diálogos |
| Motion (o antigo Framer Motion) | Diálogos, gaveta do carrinho, listas, botões | Elementos que o GSAP move |
| CSS | Vapor, brilho, foco, estados de toque | Sequências coordenadas |

Orçamento, medido no fim da Fase 2:

| Medida | Limite |
| --- | --- |
| Maior elemento visível (LCP), celular em 4G | 2,5 s |
| Resposta ao toque (INP) | 200 ms |
| Salto de layout (CLS) | 0,1 |
| JavaScript inicial da página de início | 180 KB comprimido |
| Ingredientes animados ao mesmo tempo | 12 no computador, 7 no celular |

Ponto de partida, medido na abertura da Fase 1 com celular simulado (1,6 Mbps, processador quatro vezes mais lento): LCP de 1,6 s, CLS de 0,002, 155 KB de JavaScript e 7 KB de CSS. Do JavaScript, 142 KB são do Next.js e do React. Sobram 25 KB para a loja inteira, então GSAP, gaveta do carrinho e diálogos carregam depois da primeira pintura.

Regras que garantem isso: animar só `transform` e `opacity`; o primeiro slide já vem pronto do servidor; os vizinhos carregam depois; a cena para quando sai da tela ou a aba fica oculta; com movimento reduzido, a troca é direta.

## 11. Quando algo falha

| Falha | O que o cliente ou o dono vê |
| --- | --- |
| Banco fora do ar | O cardápio continua no ar. Finalizar mostra o aviso e o WhatsApp do restaurante; o carrinho fica guardado |
| Tempo real cai | A consulta periódica continua e um selo avisa "atualizando a cada 30 segundos" |
| Internet cai ao finalizar | Tentar de novo não duplica o pedido |
| Foto não carrega | Entra o tacho ilustrado |
| JavaScript não carrega | O primeiro slide e o cardápio aparecem mesmo assim |
| Dois administradores mexem no mesmo pedido | O segundo recebe o status atual em vez de pular uma etapa |

## 12. Testes

| Nível | Ferramenta | O que cobre |
| --- | --- | --- |
| Regras de negócio | Vitest | Dinheiro, totais, horário, região, status, financeiro, contraste das cenas |
| Banco | pgTAP no Supabase local | RLS, `create_order` e igualdade entre a conta do SQL e a do TypeScript |
| Fluxos | Playwright, em tela de celular e de computador | Comprar, acompanhar, administrar, adulterar preço |
| Desempenho e acessibilidade | Lighthouse e axe | Orçamento acima, teclado, contraste |

A conta do carrinho existe em dois lugares: TypeScript, para mostrar na hora, e SQL, que é a que vale. O teste de igualdade roda os mesmos casos nas duas.

## 13. Especialidades usadas

As dez skills citadas no pedido estão instaladas neste ambiente. Nenhuma skill de UI/UX ou de motion para web está; as disponíveis de animação são para vídeo.

| Fase | Skills |
| --- | --- |
| 1 | Architecture Designer, Next.js Developer |
| 2 | React Expert, TypeScript Pro |
| 3 | SQL Pro, Postgres Pro, Security Reviewer |
| 4 | API Designer, Next.js Developer |
| 5 e 6 | React Expert, SQL Pro |
| 7 | Playwright Expert, Security Reviewer, DevOps Engineer |
