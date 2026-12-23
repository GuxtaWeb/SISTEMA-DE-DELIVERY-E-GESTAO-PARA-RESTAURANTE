# Fase 4: pedidos

O checkout passa a gravar pedidos de verdade, o dono os vê chegar no painel e o cliente acompanha pelo link. São nove cards, todos no banco local; nenhum depende do dono. **Os nove estão prontos.** O que sobrou está na [seção 6](#6-o-que-fica-para-as-próximas-fases).

**Pronto quando:** um pedido com preço adulterado é gravado com o preço certo; clicar duas vezes cria um pedido só; loja fechada não aceita pedido; o status muda na tela do cliente sem recarregar.

## 1. Como trabalhar

- Cada card é de um Líder Técnico, com pasta e ramo próprios: `feat/fase-4-01-criar-pedido`. No máximo dois ao mesmo tempo, nos pares da tabela.
- O banco local é um só. Os cards 1 e 3 mudam o esquema e nunca andam juntos. No par C, os dois usam o mesmo banco: quem precisar de `db:reset` avisa o outro antes.
- "Migration `x`" inclui três arquivos: `supabase/migrations/*_x.sql`, o teste `supabase/tests/x.test.sql` e os tipos em `types/database.ts`.
- Nenhuma dependência nova.
- O que a Fase 3 deixou anotado para cá está na [seção 8 dela](fase-3.md#8-o-que-fica-para-as-próximas-fases).

## 2. Cards

| Ordem | Card | Perfil | Depois de |
| --- | --- | --- | --- |
| A | **1. Criar pedido no banco** | Backend | |
| A | **2. Moldura do painel e tela de pedidos** | Frontend | |
| B | **3. Andamento e tempo real** | Backend | 1 |
| B | **4. Página do pedido e Pix** | Frontend | |
| C | **5. Finalizar de verdade** | Backend | 1, 3 e 4 |
| C | **6. Pedidos no painel** | Backend | 2 e 3 |
| D | **7. Agendamento** | Frontend | 5 |
| E | **8. Prova dos pedidos** | QA | 5, 6 e 7 |
| E | **9. Documentos** | GP | 8 |

### 1. Criar pedido no banco

Migration `criar_pedido`, com `create_order` ([contrato](#3-contratos)).

- **Aceite:**
  - relê do banco preço, promoção, opções, disponibilidade, horário, região, taxa, mínimo, retirada e formas de pagamento, e grava tudo em uma transação;
  - o pedido nunca grava valor vindo de fora: o "total visto" só serve para comparar;
  - a mesma chave devolve o mesmo pedido, inclusive em duas chamadas simultâneas e depois de a loja fechar;
  - recusa produto oculto, esgotado, de categoria oculta, combo com item indisponível, opção de outro produto, menos ou mais opções que o permitido;
  - só a chave secreta executa. Visitante, conta comum e administrador são recusados;
  - um teste em `tests/db` roda os mesmos casos em TypeScript e em SQL e compara: totais, promoção na virada, turno que passa da meia-noite, fuso, CEP em faixas sobrepostas, bairro com acento e abreviação.

### 2. Moldura do painel e tela de pedidos

O visual, com dados por parâmetro. Nada é ligado ao banco aqui.

- **Aceite:**
  - moldura do painel com menu lateral no computador e barra no celular, cabeçalho, nome de quem entrou e Sair;
  - o menu mostra só o que existe: por enquanto, Pedidos;
  - lista de pedidos por situação, com número, hora, cliente, tipo, total, pagamento e há quanto tempo espera; detalhe com itens, opções, observações, endereço, telefone, troco e valores;
  - botões da próxima etapa, voltar uma etapa, cancelar com confirmação e marcar como pago, conforme o tipo do pedido;
  - faixa de pedido novo, contador no menu, botão "Ativar som" e selo de conexão perdida;
  - estados vazio, carregando e erro. Funciona com o polegar em 360 px e com teclado.

### 3. Andamento e tempo real

Migration `andamento`, o Realtime ligado no banco local e a conexão do navegador.

- **Aceite:**
  - `set_order_status` e `set_payment_status` só funcionam para administrador; as mudanças permitidas estão na [seção 4](#4-status);
  - se outro aparelho já mudou o pedido, a mudança é recusada e volta o status atual;
  - `get_public_order` devolve só o que a página do cliente mostra, e só para a chave secreta;
  - pedido criado ou mudado envia um sinal **sem dado nenhum** a dois canais: o do painel, que só administrador escuta, e o do pedido, cujo nome contém o código secreto;
  - provado pela API que visitante e conta comum não escutam o canal do painel;
  - `lib/supabase/browser.ts` escuta um canal e avisa quando a conexão cai e volta. Só as telas que usam baixam esse código.

### 4. Página do pedido e Pix

`/pedido/[id]` com dados por parâmetro, e o "copia e cola" do Pix.

- **Aceite:**
  - confirmação com o número do pedido, e o andamento em etapas, conforme entrega ou retirada, com o caso cancelado;
  - itens, valores, forma de pagamento e previsão. Sem telefone e sem endereço completo: links são repassados;
  - Pix pendente mostra o copia e cola com o valor certo, o botão de copiar e o aviso de que o restaurante confirma o recebimento. Nunca diz que está pago antes disso;
  - o código Pix segue o padrão do Banco Central, com teste contra exemplos publicados: campos, tamanho, acentos e o verificador final;
  - sem chave Pix cadastrada, a página diz para combinar com o restaurante, sem inventar código;
  - link inexistente ou malformado mostra a mesma página de "não achamos". A página não vai para buscadores.

### 5. Finalizar de verdade

Liga o checkout ao banco.

- **Aceite:**
  - uma Server Action confere o formato com o esquema que já existe, aplica o limite de tentativas e chama `create_order`;
  - total diferente do visto: o cliente vê o novo valor e confirma de novo. Item que mudou, loja que fechou e região que saiu têm mensagem própria;
  - clicar duas vezes, recarregar no meio ou perder a internet não duplica. Se o pedido anterior já tinha entrado, o cliente é levado a ele e avisado;
  - o carrinho só esvazia depois de o pedido ser gravado;
  - com o banco fora do ar, o carrinho fica guardado e aparece o contato do restaurante, se houver;
  - `/pedido/[id]` lê o pedido e muda sozinha, pelo sinal ou pela consulta a cada 30 segundos;
  - sem banco configurado, a loja continua dizendo que não recebe pedidos.

### 6. Pedidos no painel

Liga a tela do card 2.

- **Aceite:**
  - `/admin/pedidos` lê com a sessão do administrador, e `/admin` leva até ela;
  - pedido novo aparece sem recarregar, com faixa, contador e som, se ativado. Nada depende da permissão de notificação do navegador;
  - sem tempo real, a consulta a cada 30 segundos continua, e o selo avisa;
  - cada ação começa com `requireAdmin()`. Mudança recusada por outro aparelho mostra o status atual;
  - sessão vencida leva à entrada, sem perder o aviso do que não foi salvo.

### 7. Agendamento

- **Aceite:**
  - desligado, nada muda na loja;
  - ligado, o cliente escolhe um horário dentro do funcionamento, até o limite de dias; com a loja fechada pelo horário, agendar é o único caminho;
  - com a loja fechada pelo botão manual, agendar também não funciona;
  - o servidor confere o horário de novo;
  - o painel e a página do pedido mostram o horário marcado.

### 8. Prova dos pedidos

Prova o "pronto quando" da fase, no navegador e pela API, contra o banco local: preço adulterado, clique duplo, loja fechada, status ao vivo em duas telas. Confere também que um cliente não vê o pedido de outro e que `npm run check:bundle` passa. As provas que servem ficam em `tests/db`.

### 9. Documentos

`docs/*.md` e `README.md`, com as decisões da fase.

## 3. Contratos

Combinados aqui para banco e telas andarem ao mesmo tempo. Quem precisar mudar um deles avisa o Gerente de Projeto antes.

**`create_order(request jsonb) → jsonb`**, só para a chave secreta:

```text
entrada  key uuid, seen_total_cents
         name, phone (só dígitos)
         fulfillment delivery|pickup
         address {cep, street, number, neighborhood, complement?, reference?} ou null
         payment pix|cash|card, change_for_cents?
         scheduled_for?   só dentro de um turno, com fuso no texto
         items [{product_id, quantity, note?, options [{option_id, quantity}]}]

saída    {result: "created",       number, public_token}
         {result: "existing",      number, public_token}   a chave já tinha virado pedido
         {result: "total_changed", total_cents}            nada gravado
         {result: "refused",       reason, …}              nada gravado
         reason: closed | items (com product_ids) | not_served | below_minimum (com missing_cents)
                 | pickup | payment | change | schedule
```

Entrada malformada é erro, não `refused`: o formato já foi conferido pelo servidor. A ordem das recusas é a da lista, e `total_changed` vem depois de todas.

**`get_public_order(token uuid) → jsonb`**, só para a chave secreta; `null` quando não existe:

```text
number, status, fulfillment, created_at, scheduled_for, um horário por etapa
eta_minutes, neighborhood
items [{name, quantity, unit_price_cents, unit_discount_cents, note, options [{group_name, name, price_cents, quantity}]}]
subtotal_cents, discount_cents, delivery_fee_cents, total_cents
payment_method, payment_status, change_for_cents
pix {key, name, city} ou null     só com Pix pendente, pedido não cancelado e chave cadastrada
```

**`set_order_status(order_id uuid, from_status, to_status) → jsonb`** e **`set_payment_status(order_id uuid, to_status) → jsonb`**, para o administrador, com a sessão dele: `{result: "ok" | "stale" | "not_allowed", status}`.

**Canais:** `painel`, privado; `pedido:<public_token>`, público, com nome impossível de adivinhar. A mensagem é vazia: quem recebe busca de novo no servidor.

## 4. Status

| De | Para |
| --- | --- |
| Aguardando confirmação | Confirmado |
| Confirmado | Em preparação |
| Em preparação | Pronto para retirada, na retirada; Saiu para entrega, na entrega |
| Pronto para retirada, Saiu para entrega | Concluído |
| Qualquer um, menos Concluído | Cancelado |
| Qualquer um, menos Aguardando e Cancelado | A etapa anterior |
| Cancelado | A última etapa por que passou |

Cada etapa grava o próprio horário. Voltar apaga o horário da etapa desfeita. O pagamento é separado do status: concluir não marca como pago, e só o administrador marca.

## 5. Escolhas

| Escolha | Por quê | Preço |
| --- | --- | --- |
| Uma função única para conferir e gravar | Entre conferir e gravar, o preço poderia mudar | Horário e região existem também em SQL; o teste de igualdade vigia |
| Sinal vazio, e não o pedido inteiro, no tempo real | Quem interceptar não aprende nada, e a permissão fica em um lugar só | Uma consulta a mais por mudança |
| O navegador do administrador recebe um token de curta duração só para escutar o canal | O cookie da sessão continua fora do alcance do JavaScript | Um pedido a mais ao abrir a tela |
| 20 envios por IP a cada 15 minutos | Muitos celulares dividem o mesmo IP da operadora | Não segura ataque grande; esse é papel do firewall |
| Telefone que já existe não troca o nome do cadastro | Quem digitasse o telefone de outra pessoa mudaria o nome dela | O pedido guarda o nome digitado; o cadastro, o primeiro |
| Sem QR do Pix | Quase todos compram pelo celular, onde não dá para ler a própria tela | No computador, o cliente copia o código |
| Loja de demonstração com banco aceita pedidos | É como se testa tudo antes da abertura | O aviso de demonstração aparece também na página do pedido |

## 6. O que fica para as próximas fases

**Antes de abrir a loja, com o dono**

- Levar as migrations `criar_pedido`, `andamento` e `agendamento` ao Supabase de verdade, com a autorização dele. Antes, conferir se o Realtime está ligado: sem `realtime.messages`, a migration `andamento` falha; sem `realtime.send`, passa, mas nenhum sinal sai.
- Entrar no painel e fazer um pedido com o banco de verdade.
- Um Pix de valor baixo com a chave real. O código foi conferido por outro leitor, nunca por um aplicativo de banco.

**Fase 5, painel**

- A tela da chave Pix pede e guarda o **tipo** da chave. Telefone sem tipo pode ser lido como CPF.
- Ligar o agendamento e limitar os dias: o banco aceita qualquer número positivo, e um valor enorme pesa na tela.
- Salvar configurações descarta a cópia guardada (`updateTag`). Sem isso, loja reaberta pode aparecer fechada por até 1 hora.
- O aviso de pedido novo só existe na tela de Pedidos. Para valer nas outras, a escuta sobe para a moldura do painel.
- Tela nova no menu é uma linha em `components/admin/shell/nav-links.ts`.
- Quem reescrever `price_order` leva junto a troca da migration `agendamento`; o teste dela acusa se faltar.

**Fase 7, testes**

- Limite de chamadas nas rotas que só leem.
- Ainda sem prova: celular e tablet de verdade, som do painel, leitor de tela, Safari e Firefox, virada da meia-noite com o painel aberto e renovação do acesso depois de 1 hora.
