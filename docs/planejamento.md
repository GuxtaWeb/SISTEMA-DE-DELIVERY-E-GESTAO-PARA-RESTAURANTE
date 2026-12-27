# Planejamento

Sistema de delivery e gestão para um restaurante que atende uma região limitada. Aqui está o que será feito, em que ordem, como saber que cada parte ficou pronta e o que falta vir do dono.

Leia também: [arquitetura](arquitetura.md) · [decisões](decisoes.md) · [identidade visual](identidade-visual.md)

## 1. O que será entregue

Duas áreas no mesmo aplicativo, sobre o mesmo banco de dados:

- **Loja**: o cliente vê o cardápio, monta o pedido, escolhe entrega ou retirada e acompanha o preparo, sem criar conta.
- **Painel**: o dono recebe os pedidos na hora, cuida do cardápio e acompanha o dinheiro.

| Área | O que entra | Fase |
| --- | --- | --- |
| Início | Banner cinematográfico, destaques, categorias, mais vendidos, promoções, combos, entrega, horário, rodapé | 2 |
| Cardápio | Categorias, busca, filtros, preço promocional, etiquetas, indisponíveis | 2 (visual), 3 (banco) |
| Produto | Tamanho, adicionais, ingredientes opcionais, observação, quantidade | 2 (visual), 3 (banco) |
| Carrinho | Editar itens e adicionais, subtotal, taxa, desconto, total; sobrevive a recarregar a página | 2 |
| Checkout | Dados, endereço, entrega ou retirada, Pix, dinheiro com troco, cartão, resumo | 2 (visual), 4 (funcional) |
| Pedidos | Criação segura, sete status, tempo real, página de acompanhamento | 4 |
| Painel | Dashboard, produtos, categorias, combos e promoções, banner, clientes, configurações | 5 |
| Financeiro | Indicadores, gráficos, despesas, relatórios, CSV, comparação entre períodos | 6 |
| Publicação | Testes de ponta a ponta, revisão de segurança, Vercel, domínio | 7 |

## 2. O que o pedido não dizia, e como resolvi

São decisões minhas. Todas são baratas de mudar agora e caras depois; se alguma não servir ao restaurante, avise.

| Situação | Como vai funcionar |
| --- | --- |
| O cliente precisa criar conta? | Não. Ao finalizar, ele recebe um link secreto para acompanhar o pedido. |
| "Centro" existe em toda cidade. Como saber se é a nossa? | O dono informa a faixa de CEP da cidade. Fora dela, o endereço é recusado mesmo com nome de bairro igual. |
| CEP e bairro indicam regiões diferentes | Vale o CEP. Se duas faixas servirem, vale a mais específica. |
| Como conta o pedido mínimo | Só na entrega, sobre os produtos já com desconto e sem a taxa. Retirada não tem mínimo. |
| O preço mudou com o item já no carrinho | O servidor recalcula. Se o total ficar diferente do que o cliente viu, ele vê o novo valor e confirma de novo. |
| O que conta como desconto | A diferença entre o preço normal e o promocional. Cupom não foi pedido e fica de fora. |
| Como o tamanho muda o preço | O produto guarda o menor preço e cada tamanho soma um acréscimo. A loja mostra "a partir de". |
| O que o Pix precisa | Chave, nome do recebedor e cidade nas Configurações. O sistema gera o "copia e cola" com o valor certo; o dono confirma quando o dinheiro cai. |
| Em que dia a venda conta | No dia em que o pedido foi concluído, no horário do restaurante. Concluído à 0h30 entra no dia seguinte. |
| Restaurante que fecha depois da meia-noite | Funciona: "18h às 2h" é um turno só. |
| Onde o dono edita o banner | Em "Combos e promoções". O menu pedido não previa um lugar. |
| "Mais vendido" é marcado ou calculado? | Na loja, é a marca que o dono liga no produto. No painel, é calculado pelas vendas. |
| Status clicado por engano | Dá para voltar uma etapa e reabrir um pedido cancelado. |
| Reembolso de um pedido já concluído | Cancela-se o pedido, e a venda sai do dia em que foi concluído. O dinheiro é devolvido fora do sistema. |
| Excluir um produto que já foi vendido | Ele sai do cardápio. Os pedidos antigos guardam nome e preço da época e não mudam. |
| Agendamento | Vem desligado. Ligado, o cliente escolhe um horário dentro do funcionamento, até dois dias à frente. O restaurante pode mudar esse limite, de 1 a 14 dias. |
| Aviso de pedido novo | Alerta na tela, contador no menu e som opcional. O navegador só libera som depois de um toque, então o painel terá um botão "Ativar som". |

## 3. Telas

| Loja | Painel |
| --- | --- |
| `/` início | `/admin/login` |
| `/cardapio` | `/admin/dashboard` |
| `/produto/[slug]` | `/admin/pedidos` |
| `/carrinho` | `/admin/produtos` |
| `/checkout` | `/admin/categorias` |
| `/pedido/[id]` acompanhamento | `/admin/promocoes` combos, promoções e banner |
| `/privacidade` política de privacidade | `/admin/financeiro` |
| | `/admin/financeiro/relatorios` |
| | `/admin/despesas` |
| | `/admin/clientes` |
| | `/admin/configuracoes` |

O `[id]` do pedido é o código secreto do link, não o número sequencial que aparece para o cliente.

## 4. Componentes

Cada um existe uma vez só. A pasta diz quem pode usar.

| Pasta | Componentes |
| --- | --- |
| `components/brand` | Símbolo, logotipo, tacho de cobre (também substitui a foto que faltar) |
| `components/animations` | Fundo de cena, vapor, explosão de ingredientes, voo até o carrinho, salto do ingrediente |
| `components/store` | Palco e título, cabeçalho e menu, banner e seus comandos, aberto/fechado, busca e filtros, tachos das categorias, card de produto, preço, etiqueta, seletor de opções, barra de pedir, gaveta e linha do carrinho, resumo de valores, etapas do checkout, linha do tempo do pedido, informações de entrega, rodapé |
| `components/admin` | Menu lateral, cabeçalho, indicador, filtro de período, tabela que vira lista no celular, selo de status, cartão e detalhe do pedido, alerta de pedido novo, editores de produto, opções, slide, região e horário, e os gráficos: vendas no tempo, comparação entre períodos, mais vendidos, formas de pagamento |
| `components/ui` | Base do shadcn/ui: botão, gaveta, campo com erro, cartão de escolha, quantidade. Entram com o painel: diálogo, menu, abas, seletor, aviso, envio de imagem |

O resumo de valores, por exemplo, é o mesmo no carrinho, no checkout, no acompanhamento e no detalhe do pedido no painel.

## 5. Fases

Uma fase só começa quando a anterior passou no "pronto quando".

### Fase 1: planejamento

Requisitos, arquitetura, identidade, componentes, estrutura inicial e as regras de negócio que não dependem do banco: dinheiro, totais, horário e região de entrega.

**Pronto quando:** lint, tipos, testes e build passam; a abertura funciona no celular e no computador, com teclado e com movimento reduzido.

**Situação:** concluída em 22 de dezembro de 2026. Conferida em navegador de computador com tela de celular simulada; em aparelho de verdade, ainda não.

### Fase 2: a loja

Cabeçalho, banner com explosão de ingredientes, categorias, cardápio, produto, carrinho e checkout visual. Usa um cardápio de demonstração marcado como exemplo na própria tela.

**Pronto quando:** o banner troca sem travar em celular intermediário; cliques repetidos nas setas não quebram a cena; o carrinho sobrevive a recarregar; o checkout valida todos os campos. Como ainda não há onde gravar, o último passo avisa que os pedidos não estão ligados, em vez de fingir que enviou.

**Situação:** concluída em 23 de dezembro de 2026. Conferida em navegador de computador com tela e velocidade de celular simuladas ([medidas](arquitetura.md#10-animação-e-desempenho)). Faltam um aparelho de verdade, o Safari e um leitor de tela.

### Fase 3: banco e segurança

Supabase, migrations, políticas de acesso, Storage, login do administrador e o cardápio vindo do banco. Os 15 cards, as tabelas e o que depende de você estão em [Fase 3](fase-3.md).

**Pronto quando:** a loja lê do banco; testes provam que um visitante não lê pedidos nem escreve preços; nenhuma chave secreta aparece no código enviado ao navegador.

**Situação:** pronta no banco local em 23 de dezembro de 2026. O projeto de verdade no Supabase foi ligado depois, com a [lista do dono](fase-3.md#6-o-que-só-o-dono-pode-fazer), e a entrada no painel funciona com ele.

### Fase 4: pedidos

Checkout funcional, criação no servidor, Pix, troca de status, tempo real, tela de pedidos no painel e acompanhamento pelo cliente. Os cards e os contratos entre eles estão em [Fase 4](fase-4.md).

**Pronto quando:** um pedido com preço adulterado é gravado com o preço certo; clicar duas vezes cria um pedido só; loja fechada não aceita pedido; o status muda na tela do cliente sem recarregar.

**Situação:** pronta no banco local em 23 de dezembro de 2026, com as tabelas e funções no Supabase de verdade. Falta fazer um pedido com ele.

### Fase 5: painel

Dashboard, produtos, opções, categorias, combos, promoções, banner, clientes e configurações. O restaurante cadastra e configura tudo sozinho ([decisão 33](decisoes.md)):

- **Cardápio:** categorias, produtos com preço, promoção e foto, tamanhos, adicionais e combos.
- **Restaurante:** nome, logotipo, descrição, telefone, WhatsApp, endereço, horários, tempo de preparo e o botão de abrir e fechar.
- **Entrega e pagamento:** CEPs da cidade, regiões com taxa, prazo e mínimo, retirada, formas de pagamento e chave Pix.
- **Primeiro acesso:** uma lista do que falta para abrir. A loja só aceita pedidos quando o essencial está preenchido.

Os cards e os contratos entre eles estão em [Fase 5](fase-5.md).

**Pronto quando:** partindo de um banco vazio, uma pessoa sem conhecimento técnico cadastra um produto com foto pelo celular, configura o restaurante e recebe o primeiro pedido, sem ajuda e sem mexer no código.

**Situação:** pronta no banco local em 26 de dezembro de 2026, conferida em navegador de computador com tela de celular simulada. As tabelas e funções já estão no Supabase de verdade. O uso está no [guia do painel](guia-do-painel.md).

### Fase 6: financeiro

Indicadores, despesas, gráficos, relatórios e exportação. Os cards estão em [Fase 6](fase-6.md).

**Pronto quando:** os totais batem com um exemplo conferido à mão; o CSV abre no Excel em português com acentos e vírgulas certos.

**Situação:** pronta em 26 de dezembro de 2026, no banco local e com a tabela no Supabase de verdade. Os totais batem com um mês somado à mão, e o dono conferiu os arquivos no Excel.

### Fase 7: testes e publicação

Testes de ponta a ponta, revisão de segurança, desempenho, acessibilidade e o guia completo de publicação. Entram também a marca, as fotos e a cozinha de verdade no lugar dos exemplos, e a liberação do site para os buscadores (`isProvisional` em `config/brand.ts`). Os cards estão em [Fase 7](fase-7.md).

**Pronto quando:** o fluxo inteiro passa em Android e iPhone, e o site está no domínio do restaurante.

**Situação:** em 27 de dezembro de 2026, a loja está no ar no endereço da Vercel, fechada. Faltam as provas em aparelhos e o domínio, feitos com o dono. O resto está pronto, provado no banco local e nos motores do Chrome, do Firefox e do Safari, no computador.

## 6. Dados do restaurante

Nada disto foi inventado no sistema. Cardápio, fotos e configurações são preenchidos pelo próprio restaurante, no [painel](guia-do-painel.md). Até lá, a coluna da direita vale.

| O quê | Quando | Enquanto isso |
| --- | --- | --- |
| Nome, logotipo e tipo de cozinha | Painel, Fase 5 | Marca provisória "Tacho" |
| Fotos de 3 a 6 pratos recortados e dos ingredientes soltos ([como fotografar](identidade-visual.md#6-fotos)) | Painel, Fase 5 | Pratos e ingredientes de exemplo, em 3D, feitos para este projeto |
| Cardápio: categorias, produtos, preços, tamanhos, adicionais | Painel, Fase 5 | Demonstração marcada como exemplo |
| Projeto no Supabase: endereço e chaves | Feito na Fase 3 | |
| E-mail de quem vai administrar | `npm run criar-admin`, uma vez por pessoa | Um administrador criado |
| Telefone, WhatsApp, endereço, horários | Painel, Fase 5 | Telefone e endereço vazios; horário de exemplo |
| Faixa de CEP da cidade, bairros, taxas, prazos | Painel, Fase 5 | Regiões de exemplo, com o aviso na tela |
| Chave Pix, nome do recebedor e cidade | Painel, Fase 5 | Pix só na demonstração |
| Texto da política de privacidade | Fase 7: o dono aprova | Rascunho em `/privacidade`, e a página diz que é |
| Conta na Vercel | Fase 7 | Criada, no plano gratuito |
| Domínio | Fase 7 | Falta ligar à loja |

Chaves secretas vão direto no arquivo `.env.local` ou no painel da Vercel. Nunca por mensagem, print ou commit.

## 7. Contas e custos

Valores consultados em dezembro de 2026.

| Serviço | Para desenvolver | Para funcionar de verdade |
| --- | --- | --- |
| Vercel | Gratuito | US$ 20/mês: o plano gratuito é só para uso [não comercial](https://vercel.com/pricing) |
| Supabase | Gratuito | US$ 25/mês recomendado: o gratuito [pausa após uma semana de pouco uso](https://supabase.com/kb/faqs/platform/free-project-pausing) e [não inclui backup automático](https://supabase.com/pricing) |
| GitHub | Gratuito | Gratuito |
| Domínio `.com.br` | | Cobrança anual do Registro.br |

## 8. Riscos

| Risco | O que faço a respeito |
| --- | --- |
| **Fotos.** A loja depende delas mais do que de qualquer código | Os pratos de exemplo seguram a composição, e a especificação das fotos já está escrita |
| Animação pesada em celular simples | Limite de ingredientes por tela, só propriedades que a placa de vídeo resolve, medição no fim da Fase 2 |
| Pedido perdido por queda de internet | O carrinho fica no aparelho, e reenviar não duplica o pedido |
| Dono não vê o pedido novo | Tempo real com consulta periódica de reserva e aviso quando a conexão cai |
| Dados pessoais de clientes (LGPD) | Coleta só o necessário para entregar; o acesso é restrito ao administrador; a política de privacidade precisa ser aprovada pelo restaurante |
| Resultado financeiro interpretado como lucro | O nome é "resultado operacional estimado", com a fórmula visível na tela |
