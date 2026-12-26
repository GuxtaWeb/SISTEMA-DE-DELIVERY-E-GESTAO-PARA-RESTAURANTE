# Fase 5: painel

O restaurante cadastra e configura tudo sozinho, sem conhecimento técnico e sem mexer no código. São onze cards, todos no banco local.

**Situação:** pronta no banco local em 26 de dezembro de 2026. Falta levar as tabelas e funções das Fases 4 e 5 ao Supabase de verdade ([seção 5](#5-o-que-fica-para-as-próximas-fases)).

**Pronto quando:** partindo de um banco vazio, uma pessoa sem conhecimento técnico cadastra um produto com foto pelo celular, configura o restaurante e recebe o primeiro pedido, sem ajuda.

## 1. Como trabalhar

- Cada card é de um Líder Técnico, com pasta e ramo próprios: `feat/fase-5-01-banco-painel`. No máximo dois ao mesmo tempo, nos pares da tabela.
- O banco local é um só. Só os cards 1 e 8 têm migration; quem precisar de `db:reset` avisa o outro antes, e o `db:test` roda sozinho.
- "Migration `x`" inclui três arquivos: `supabase/migrations/*_x.sql`, o teste `supabase/tests/x.test.sql` e os tipos em `types/database.ts`.
- Nenhuma dependência nova, com uma exceção: Recharts, no card 8.
- Vale para toda tela e toda ação:
  - a página começa com `requireAdmin()`. A ação que salva começa com `getAdmin()` e, sem administrador, devolve "sua entrada venceu" ao formulário: o desvio de `requireAdmin()` apagaria o que foi digitado;
  - a entrada é conferida com Zod no servidor. A tela só ajuda; quem decide é o servidor, e depois o banco;
  - ao salvar, chama `updateTag` com a etiqueta certa, e a próxima visita à loja já mostra a mudança;
  - falha ao salvar não perde o que foi digitado. Sair com mudança não salva pede confirmação;
  - apagar pede confirmação e diz o que acontece com o que depende daquilo;
  - funciona com o polegar em 360 px e com teclado, com estados vazio, carregando e erro;
  - os textos falam como o dono fala: "Esgotado hoje", e não "indisponível"; "Aparece no cardápio", e não "ativo".
- As peças prontas estão em `/painel-exemplo`, tela Peças. Tela nova usa `AdminPage`, e a escuta de pedidos é uma só, a da moldura.
- Tela nova no menu é uma linha em `components/admin/shell/nav-links.ts`. O menu mostra só o que existe.

## 2. Cards

| Ordem | Card | Perfil | Depois de |
| --- | --- | --- | --- |
| A | **1. Banco do painel** | Backend | |
| A | **2. Peças do painel** | Frontend | |
| B | **3. Fotos e categorias** | Backend | 1 e 2 |
| B | **4. Restaurante e horários** | Frontend | 1 e 2 |
| C | **5. Produtos e opções** | Frontend | 3 |
| C | **6. Entrega e pagamento** | Backend | 4 |
| D | **7. Combos, destaques e banner** | Frontend | 5 |
| D | **8. Início do painel e clientes** | Backend | 2 |
| E | **9. Primeiro acesso e loja vazia** | Frontend | 5, 6 e 7 |
| F | **10. Prova do painel** | QA | todos |
| F | **11. Documentos** | GP | 10 |

### 1. Banco do painel

Migration `painel`: as colunas que faltam e as funções que gravam em mais de uma tabela.

- **Aceite:**
  - `restaurant_settings` ganha nome, descrição, logotipo (caminho e medidas, os três juntos ou nenhum) e o tipo da chave Pix. O visitante lê os três primeiros, e nunca os dados do Pix;
  - as funções da [seção 3](#3-contratos) gravam tudo ou nada, com a sessão do administrador e sob a RLS. Visitante, conta comum e ex-administrador são recusados;
  - o banco passa a recusar o que hoje só a tela impediria: combo dentro de combo, turnos sobrepostos (inclusive o que passa da meia-noite e o de sábado para domingo), chave Pix que não combina com o tipo e caminho de foto com `../`;
  - o cardápio de demonstração continua carregando, e os testes que já existem continuam passando.

### 2. Peças do painel

O visual, com dados por parâmetro, em `/painel-exemplo`. Nada é ligado ao banco aqui.

- **Aceite:**
  - em `components/ui`: diálogo de confirmação, chave de liga e desliga, seletor, área de texto e aviso de "salvo" ou "não salvou". Campo de dinheiro que aceita "12,50" e devolve centavos;
  - em `components/admin`: lista que se reordena com o dedo, com o mouse e com o teclado; cartão de formulário com barra de salvar fixa; envio de foto com prévia, andamento, trocar e remover;
  - o aviso de pedido novo, com contador e som, sobe da tela de Pedidos para a moldura, e passa a valer em qualquer tela do painel. Uma escuta só por aba, e a tela de Pedidos continua igual;
  - `components/admin/orders/use-now.ts` e `hooks/use-store-status.ts` viram um relógio só;
  - menu com grupos, pronto para as telas que vêm: no celular, as principais na barra e o resto em "Mais".

### 3. Fotos e categorias

A primeira tela de cadastro inteira, que serve de modelo para as outras.

- **Aceite:**
  - a foto sai do celular direto para o Storage, com endereço assinado no servidor depois de conferir o papel. Antes de enviar, o aparelho a reduz e a grava em WebP, ou em JPEG no iPhone, que não grava WebP (PNG, se tiver transparência): foto de 10 MB não gasta os dados de quem cadastra nem de quem compra;
  - foto deitada ou de pé aparece certa. Arquivo que não é foto é recusado com um aviso claro, no aparelho e no servidor;
  - foto trocada usa nome novo. A antiga é apagada depois de a nova ser salva, e falha ao apagar não desfaz o cadastro;
  - criar, editar, reordenar, esconder e apagar categoria. Com produtos dentro, apagar não é possível, e a tela diz quantos são;
  - o endereço (`slug`) nasce do nome e não muda quando o nome muda, para não quebrar links;
  - a cena é escolhida pela imagem dela, não pelo nome.

### 4. Restaurante e horários

`/admin/configuracoes`, com nome, logotipo, descrição, telefone, WhatsApp, endereço, tempo de preparo, horários, agendamento e o botão de abrir e fechar.

- **Aceite:**
  - nome, logotipo e descrição passam a vir do banco em toda a loja, no painel, no título das páginas e na imagem de compartilhamento. Sem eles, vale `config/brand.ts`;
  - nome comprido e nome com acento cabem no cabeçalho, no rodapé e na imagem de compartilhamento;
  - vários turnos por dia, com "copiar para os outros dias". O turno que termina no dia seguinte é dito com todas as letras: "fecha às 2h de sábado";
  - o botão de abrir e fechar fica à vista em todo o painel e diz até quando vale: "Fechado. Só abre quando você abrir";
  - agendamento liga e desliga, de 1 a 14 dias;
  - telefone e WhatsApp são conferidos. O WhatsApp vira um botão na loja.

### 5. Produtos e opções

- **Aceite:**
  - lista com foto, preço e busca, separada por categoria. "Esgotado hoje" e "Aparece no cardápio" mudam ali mesmo, com um toque;
  - criar, editar, duplicar, reordenar e apagar. Os pedidos antigos não mudam. Produto que faz parte de um combo não é apagado, e a tela diz qual combo;
  - preço, preço promocional com início e fim opcionais, etiqueta, "mais vendido" e "destaque". O promocional precisa ser menor, e a data está no fuso do restaurante;
  - tamanhos, adicionais e "retirar ingrediente", criados dentro do produto e reaproveitáveis em outros. Mudar um grupo usado por vários avisa quais são;
  - opção de retirar é gravada com "Sem" na frente, porque é assim que a cozinha lê;
  - a prévia mostra o cartão como sai na loja.

### 6. Entrega e pagamento

- **Aceite:**
  - CEPs da cidade, taxa e pedido mínimo padrão, e regiões com bairros, faixas de CEP, taxa, mínimo e prazo próprios, ativas ou não;
  - um campo "testar um CEP" responde em qual região ele cai, com que taxa e prazo, usando a mesma regra da loja;
  - regiões que se cruzam avisam qual vale. Região sem bairro nem CEP não é salva;
  - retirada, formas de pagamento e Pix. A tela pede primeiro o **tipo** da chave (CPF, CNPJ, telefone, e-mail ou aleatória), confere o formato e mostra o copia e cola de R$ 0,01 para o dono testar no banco dele;
  - desligar entrega e retirada juntas, ou todas as formas de pagamento, não é possível.
  - as telas de configuração, as do card 4 também, reabrem com o que está salvo agora, sem apagar o que foi digitado: guardada pelo Next, a tela mostraria o valor antigo e desfaria a mudança de outro aparelho. O modelo é o `CategoryEditor`.

### 7. Combos, destaques e banner

`/admin/promocoes`.

- **Aceite:**
  - criar, editar e apagar combo: itens, quantidades, preço, foto. A tela mostra quanto o cliente economiza;
  - as promoções em um lugar só, com o que está valendo, o que vai começar e o que acabou;
  - banner: escolher o produto ou a categoria de destino, textos, cena, foto e ingredientes, com prévia animada. Reordenar e esconder;
  - slide cujo produto saiu do cardápio aparece com aviso, e não leva o cliente a uma página que não existe;
  - foto comum, sem recorte, fica bem no banner.

### 8. Início do painel e clientes

Migration `indicadores`. `/admin/dashboard` e `/admin/clientes`.

- **Aceite:**
  - faturamento de hoje e do mês, quantidade de pedidos, ticket médio, aguardando confirmação, mais vendidos, gráfico de vendas e vendas recentes, sempre do banco;
  - períodos: hoje, ontem, 7 dias, 30 dias, este mês e personalizado, no fuso do restaurante. Só pedido concluído conta como venda, na data em que foi concluído, como diz o [planejamento](planejamento.md#2-o-que-o-pedido-não-dizia-e-como-resolvi);
  - a soma é feita no banco, por função que só o administrador executa, e bate com um exemplo conferido à mão;
  - clientes com busca por nome e telefone, número de pedidos, total gasto e último pedido; no detalhe, os endereços e os pedidos;
  - o gráfico tem o mesmo conteúdo em texto, e o Recharts só é baixado nesta tela;
  - `/admin` passa a abrir o início.

### 9. Primeiro acesso e loja vazia

- **Aceite:**
  - o início mostra o que falta para abrir, em ordem, com um botão para cada passo: nome e telefone; uma categoria e um produto; horários; entrega ou retirada; pagamento. Some quando tudo está pronto;
  - enquanto falta algo essencial, o botão de abrir explica o que falta e não abre;
  - a loja sem produto, sem horário ou sem região tem telas próprias, bonitas, sem seção vazia nem erro. Sem banner cadastrado, o início continua digno;
  - dado de demonstração nunca aparece com banco de verdade ligado.

### 10. Prova do painel

Prova o "pronto quando" no navegador, em tela de celular: banco vazio (`npx supabase db reset --no-seed --yes`), conta nova, do primeiro acesso ao primeiro pedido confirmado, sem tocar no banco. Ataca toda ação com visitante, conta comum e ex-administrador. Duas abas editando a mesma coisa, internet caindo ao salvar, foto enorme. `npm run check:bundle` passa. As provas que servem ficam em `tests/db`.

### 11. Documentos

`docs/*.md` e `README.md`, com as decisões da fase e um guia curto para o dono: `docs/guia-do-painel.md`.

## 3. Contratos

Combinados aqui para banco e telas andarem ao mesmo tempo. Quem precisar mudar um deles avisa o Gerente de Projeto antes.

**Colunas novas em `restaurant_settings`:** `name`, `description`, `logo_path`, `logo_width`, `logo_height` e `pix_key_type` (`cpf`, `cnpj`, `phone`, `email`, `random`). Todas podem ser nulas. O tempo de preparo é a coluna que já existe, `pickup_minutes`.

**Funções**, todas para o administrador, com a sessão dele. Recebem o cadastro inteiro como deve ficar e gravam em uma transação; `id` nulo cria:

```text
save_product(product jsonb) → uuid
    os campos de products, mais group_ids [uuid] na ordem
save_option_group(option_group jsonb) → uuid
    name, kind, min_select, max_select, options [{id?, name, price_cents, max_quantity, is_available, foto}]
    opção que não veio na lista é apagada
save_combo(combo jsonb) → uuid
    os campos de products, mais items [{product_id, quantity}] na ordem
save_business_hours(shifts jsonb) → void
    [{weekday, opens_at, closes_at}]: a semana inteira
save_sort_order(target text, ids uuid[]) → void
    target: categories | products | delivery_zones | featured_slides
```

O resto (categoria, região, slide, configurações) é gravado direto na tabela, sob a RLS que já existe.

**Fotos:** o caminho no bucket `cardapio` é `<pasta>/<uuid>.<extensão>`, com extensão `webp`, `jpg` ou `png` e pasta `produtos`, `opcoes`, `banner` ou `marca`. A tela recebe do servidor um endereço assinado para aquele caminho e devolve `{path, width, height}` ao salvar; o servidor confere que o arquivo existe.

## 4. Escolhas

| Escolha | Por quê | Preço |
| --- | --- | --- |
| Salvar por função no banco quando há mais de uma tabela | A internet do restaurante cai no meio, e meio produto salvo confunde a loja | Mais cinco funções para manter |
| Reduzir a foto no aparelho | Rápido no 4G, e a Vercel limita o tamanho do que passa por ela | O aparelho muito antigo demora alguns segundos |
| Tempo de preparo é o tempo de retirada | É a mesma informação, e já aparece na loja | Um valor só, para qualquer produto |
| A loja nova nasce fechada, e abrir ou seguir os horários exige o essencial, conferido no servidor do painel. Só com retirada, o endereço entra na conta | Loja aberta sem telefone, sem entrega ou sem endereço para retirar só gera pedido perdido | O banco não confere o cadastro. Depois de aberta, apagar o telefone não a fecha: o início avisa |
| Clientes sem apagar | O pedido guarda histórico | Pedido de exclusão de dados é atendido à mão até a Fase 7, que decide isso com a política de privacidade |
| A última gravação vale quando duas pessoas editam o mesmo cadastro | É raro em um restaurante só | A segunda sobrescreve a primeira; o card 10 confere que nada fica pela metade |

## 5. O que fica para as próximas fases

**Antes de abrir a loja, com o dono**

- Levar ao Supabase de verdade as migrations das Fases 4 e 5, com a autorização dele: `criar_pedido`, `andamento`, `agendamento`, `painel`, `indicadores` e `loja_nasce_fechada`. A conferência do Realtime está na [Fase 4](fase-4.md#6-o-que-fica-para-as-próximas-fases).
- Entrar no painel com o banco de verdade e seguir o [guia](guia-do-painel.md), de preferência em um celular.

**Limites conhecidos**

- Ao criar, se a resposta se perde, a tela manda conferir a lista, mas não impede de criar de novo. Impedir pede uma chave por envio no banco, como a dos pedidos.
- Se a queda for entre o servidor e o banco, a tela diz "Não deu para salvar", e pode ter gravado. O conserto é em `services/panel-save.ts`.
- Foto enviada e não salva fica solta no armazenamento.
- "Promoções" e "Combos" ficam no menu da loja mesmo sem nenhum, e o carrinho vazio convida ao cardápio mesmo sem produto.
- Com a letra em 200%, no celular, o ano do campo "Dia" dos pedidos encerrados encosta no ícone, e "Aberto até…" encosta na foto do cardápio.

**Fase 6, financeiro**

- O início do painel conta pedido concluído mesmo sem pagamento marcado. O financeiro segue a mesma regra.

**Fase 7, testes e publicação**

- Recuperar a senha do painel. Hoje, quem cuida do sistema troca com `npm run criar-admin`.
- Apagar os dados de um cliente que pedir, junto com a política de privacidade.
- Ainda sem prova: celular de verdade e leitor de tela.
