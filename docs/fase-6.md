# Fase 6: financeiro

O dono vê quanto vendeu, quanto gastou e o que sobrou, compara com outro período e leva os números para o Excel. São oito cards, todos no banco local.

**Situação:** pronta em 26 de dezembro de 2026, com a migration `financeiro` já no Supabase de verdade. Os totais batem com um mês somado à mão. Falta abrir os três arquivos no Excel de verdade ([seção 5](#5-o-que-fica-para-as-próximas-fases)).

**Pronto quando:** os totais batem com um exemplo conferido à mão; o CSV abre no Excel em português com acentos e vírgulas certos.

## 1. Como trabalhar

- Cada card é de um Líder Técnico, com pasta e ramo próprios: `feat/fase-6-02-banco-financeiro`. No máximo dois ao mesmo tempo, nos pares da tabela.
- O banco local é um só. Só o card 2 tem migration e usa `db:reset`. Nos pares que dividem o banco, o `db:test` roda sozinho, com aviso antes.
- Pedido ou despesa de prova muda a soma de quem estiver testando ao lado. Cada card usa um mês do passado só dele, combinado no brief, e apaga no fim o que criou.
- "Migration `x`" inclui três arquivos: `supabase/migrations/*_x.sql`, o teste `supabase/tests/x.test.sql` e os tipos em `types/database.ts`.
- Nenhuma dependência nova. O Recharts já veio na Fase 5.
- Vale para toda tela e toda ação o que está na [seção 1 da Fase 5](fase-5.md#1-como-trabalhar): `requireAdmin()` na página e na rota, `getAdmin()` na ação, Zod no servidor, 360 px, teclado, e estados vazio, carregando e erro. A loja não lê nada do financeiro, então aqui não há `updateTag`.
- O banco soma; as contas derivadas (receita, ticket, resultado, comparação) saem de `lib/calculations/finance.ts`. Nenhuma tela refaz conta.
- Os nomes são os da [arquitetura](arquitetura.md#6-dinheiro). "Lucro" não aparece em lugar nenhum: é "Resultado operacional estimado", com a fórmula à vista.

## 2. Cards

| Ordem | Card | Perfil | Depois de | Banco local |
| --- | --- | --- | --- | --- |
| A | **1. Contas e CSV** | Backend | | Não usa |
| B | **2. Banco do financeiro** | Backend | Fase 5, card 10 | **Só ele** |
| B | **3. Gráficos** | Frontend | 1 | Não usa |
| C | **4. Despesas** | Frontend | 2 | Divide com o 5 |
| C | **5. Indicadores e comparação** | Frontend | 1, 2 e 3 | Divide com o 4 |
| D | **6. Relatórios e CSV** | Backend | 4 e 5 | Usa |
| E | **7. Prova do financeiro** | QA | 6 | **Só ele** |
| F | **8. Documentos** | GP | 7 | Não usa |

Os cards 1 e 3 podem andar enquanto a Fase 5 termina: só criam arquivos e não tocam no banco. O 2 espera a prova do painel soltar o banco. Os cards 4 e 5 mexem os dois em `components/admin/shell/nav-links.ts`, uma linha cada um: quem for juntado depois resolve.

### 1. Contas e CSV

Este plano, `lib/calculations/finance.ts` e `lib/utils/csv.ts`. Sem tela e sem banco.

- **Aceite:**
  - as contas da arquitetura, em centavos inteiros: bruto, descontos, receita de vendas, taxas de entrega, ticket médio, despesas e resultado operacional estimado;
  - só pedido concluído conta, pela data de conclusão, no fuso do restaurante. Os cancelados são só contados, pela data do cancelamento;
  - período anterior e comparação, inclusive quando o anterior é zero ou negativo;
  - o CSV do [contrato](#csv);
  - testes com o exemplo da arquitetura, período vazio, virada da meia-noite e valores grandes.

### 2. Banco do financeiro

Migration `financeiro`: a tabela `expenses` e a função `financial_summary`, como na [seção 3](#3-contratos).

- **Aceite:**
  - o administrador lê, cria, edita e apaga despesas com a própria sessão, sob a RLS. Visitante, conta comum, ex-administrador e chave secreta são recusados nas quatro operações;
  - o banco recusa nome vazio ou longo, valor zero, negativo ou quebrado, categoria que não existe e data fora de 2000 a 2099;
  - `financial_summary` só responde ao administrador e reaproveita `private.require_admin` e `private.require_period`;
  - os mesmos casos rodam na função do banco e em `sumFinance`, e o teste falha se divergirem ([decisão 4](decisoes.md#4-centavos-inteiros-conta-em-dois-lugares)). Entre eles, o exemplo da arquitetura, pedido concluído às 23h59 e à 0h, pedido cancelado e pedido pendente;
  - `sumFinance` só cobre os totais. O resto é provado pela soma: a dos `points` é igual aos totais em dia, semana e mês, inclusive com semana e mês cortados pelo período, e a das categorias é igual às despesas. Um caso de cada um é conferido à mão;
  - no mesmo período, bruto menos descontos é igual ao `sales_cents` de `sales_summary`, e a soma das formas de pagamento é igual à receita mais as taxas;
  - índices: despesas por data e pedidos cancelados por data de cancelamento;
  - com um ano de 100 pedidos por dia, a função responde em menos de 1 segundo no banco local.

### 3. Gráficos

As peças em `components/admin/finance`, com dados por parâmetro, em `/painel-exemplo`. Nada é ligado ao banco aqui.

- **Aceite:**
  - faturamento por dia, por semana e por mês, a partir do `SalesChart` da Fase 5, que passa a aceitar a semana. A barra é a receita de vendas; a tabela ao lado mostra também o bruto e os descontos;
  - comparação entre dois períodos, com receita, taxas, despesas e resultado lado a lado. O resultado negativo desce do zero e é dito também em palavras, não só pela cor;
  - produtos mais vendidos, formas de pagamento e despesas por categoria em barras deitadas, com nome, valor e porcentagem escritos;
  - todo gráfico tem o mesmo conteúdo em tabela, respeita o pedido de menos movimento e só é baixado na tela que o usa;
  - período sem venda mostra uma frase, e não um gráfico vazio.

### 4. Despesas

`/admin/despesas`.

- **Aceite:**
  - criar, editar e apagar, com nome, categoria, valor, data e descrição. A data já vem com o dia de hoje, no fuso do restaurante, e data futura é recusada;
  - lista da mais recente para a mais antiga, de 50 em 50, com filtro de período e de categoria. O total mostrado é o do filtro inteiro, e não o da página;
  - apagar pede confirmação, com o nome e o valor da despesa, e diz que o resultado do período muda;
  - enviar duas vezes não cria duas: o `id` nasce no formulário;
  - depois de salvar, "Lançar outra" mantém a data e a categoria.

### 5. Indicadores e comparação

`/admin/financeiro`, com os números de cima, a comparação e os gráficos do card 3.

- **Aceite:**
  - os oito indicadores do pedido: faturamento bruto, vendas concluídas, pedidos cancelados, taxas de entrega, descontos, despesas, resultado operacional estimado e ticket médio;
  - a tela mostra a conta como se faz no papel: bruto − descontos = receita; receita + taxas − despesas = resultado. Junto do resultado, uma frase diz que ele não inclui impostos nem outros custos que não foram lançados;
  - períodos: os do início do painel, mais "mês passado";
  - comparação com o período anterior por padrão, ou com outras datas à escolha. A tela diz as datas dos dois e avisa quando têm quantidades de dias diferentes;
  - sem base de comparação não há porcentagem, e a tela diz por quê: "antes era zero" ou "antes era negativo". Nunca "infinito" ou "100%". Aumento de despesa não é pintado de verde;
  - gráfico por dia, semana ou mês. "Por dia" só até 62 dias, para caber no celular;
  - no início do painel, "Faturamento" passa a se chamar "Receita de vendas", que é a conta que já está lá.

### 6. Relatórios e CSV

`/admin/financeiro/relatorios`, com as abas Vendas e Despesas, e a rota que baixa os arquivos.

- **Aceite:**
  - vendas do período, com número, data, forma de entrega, pagamento e valores, de 50 em 50, e o número leva ao pedido. As despesas são a mesma lista do card 4;
  - três arquivos, no formato do [contrato](#csv): vendas, despesas e resumo, este com a comparação. As datas são escritas aqui, no fuso do restaurante, com teste na virada da meia-noite: o gerador do card 1 recebe texto pronto;
  - o arquivo tem o período inteiro, e não só a página. O PostgREST devolve no máximo 1.000 linhas por vez: a leitura continua da última linha recebida e a rota envia aos poucos, porque a Vercel limita o tamanho da resposta;
  - se uma leitura falhar no meio, o download falha. Nunca entrega um arquivo incompleto como se estivesse certo;
  - sem administrador, a rota desvia para a entrada, como as outras do painel, e nenhum dado sai. A resposta não é guardada por ninguém (`no-store`);
  - as somas das colunas batem com os indicadores da tela.

### 7. Prova do financeiro

Prova o "pronto quando". Um mês inteiro de exemplo, somado à mão em uma planilha separada, contra a tela, os gráficos, as tabelas e os três arquivos. Pedido concluído e depois voltado uma etapa sai da conta. Pedido que vira a meia-noite, virada de mês e de ano. Os arquivos abertos no Excel em português, com acento, aspas, quebra de linha e uma despesa chamada `=1+1`. Ataca a tabela, a função, as ações e a rota com visitante, conta comum e ex-administrador. `npm run check:bundle` passa. As provas que servem ficam em `tests/db`.

O Excel precisa ser o de verdade, na conferência final com a pessoa: outro programa não prova o mesmo.

### 8. Documentos

`docs/*.md`, `README.md` e o capítulo do financeiro no guia do dono, com as decisões da fase.

## 3. Contratos

Combinados aqui para banco e telas andarem ao mesmo tempo. Quem precisar mudar um deles avisa o Gerente de Projeto antes.

### Tabela `expenses`

| Coluna | Regra |
| --- | --- |
| `id` | `uuid`, chave, com valor padrão. A tela manda o dela |
| `name` | texto obrigatório, com algo além de espaços, até 80 |
| `category` | enum `expense_category` |
| `amount_cents` | `integer`, maior que zero |
| `spent_on` | `date`: o dia do gasto, sem hora nem fuso |
| `description` | texto opcional, até 500; vazio é nulo |
| `created_at` | `timestamptz` |

| `expense_category` | Na tela |
| --- | --- |
| `ingredients` | Ingredientes |
| `packaging` | Embalagens |
| `staff` | Funcionários |
| `rent` | Aluguel |
| `energy` | Energia |
| `water` | Água |
| `marketing` | Marketing |
| `other` | Outros |

RLS ligada, com uma política só, `expenses_admin_all`, para `authenticated` que passe em `private.is_admin()`. `grant` de leitura e escrita só para `authenticated`; nada para `anon` nem `service_role`. A tela grava e lista direto na tabela, como categoria e região na Fase 5.

### Função `financial_summary`

Só leitura, `security invoker`, para o administrador. Os dois dias contam, no fuso do restaurante, até 366 dias.

```text
financial_summary(from_day date, to_day date, step text) → jsonb
    step: day | week | month
    completed_orders, cancelled_orders,
    gross_cents, discount_cents, delivery_fee_cents, expense_cents
    points     [{at, orders, gross_cents, discount_cents, delivery_fee_cents, expense_cents}]
    payments   [{method, orders, total_cents}]
    categories [{category, amount_cents}]
```

- Devolve só somas. Receita, ticket e resultado saem de `financeReport`.
- `points` traz todos os passos do período, os zerados também. `at` é o dia (`2026-12-24`), a segunda-feira da semana (`2026-12-21`) ou o mês (`2026-12`). A primeira semana e o primeiro mês podem começar antes de `from_day`, mas só somam o que está no período.
- `payments` soma o que os clientes pagaram, com a taxa de entrega.
- A comparação chama a função duas vezes. Os mais vendidos vêm de `sales_summary`, que já existe, e as listas de vendas e de despesas são lidas direto das tabelas.

### Contas

Em `lib/calculations/finance.ts`, sem banco nem relógio:

| Função | Faz |
| --- | --- |
| `sumFinance` | Soma pedidos e despesas de um período. É a conta do banco em TypeScript, para uma conferir a outra |
| `financeReport` | Das somas, tira receita, ticket médio e resultado |
| `previousDays`, `previousMonth` | O período anterior |
| `compare` | Diferença em centavos e em porcentagem |

- **Ticket médio:** arredondado ao centavo, meio para cima, como no banco. Sem venda, é nulo, e não zero.
- **Período anterior:** a mesma quantidade de dias, logo antes. Em "este mês", os mesmos dias do mês passado: de 1 a 26/12 compara com 1 a 26/11. Mês completo compara com mês completo, mesmo que um tenha 30 dias e o outro 31.
- **Porcentagem:** com uma casa. É nula quando o valor anterior é zero ou negativo, porque a conta não quer dizer nada; a diferença em reais continua valendo.

### CSV

| Item | Formato |
| --- | --- |
| Arquivo | UTF-8 com BOM, que é o que faz o Excel ler os acentos |
| Separador e fim de linha | `;` e CRLF, também na última linha |
| Dinheiro | `1234,56` ou `-12,50`: sem `R$` nem ponto de milhar, para o Excel somar |
| Data | `24/12/2026` e `24/12/2026 18:30`, no fuso do restaurante |
| Vazio | nada entre os separadores |
| Texto com `;`, aspas ou quebra de linha | entre aspas, com as aspas de dentro dobradas |
| Texto que o Excel leria como fórmula | ganha um `'` na frente |

O `'` aparece na célula: é o preço de o texto não virar conta. Número nunca ganha: `-12,50` continua sendo um valor. O tipo é escolhido por quem monta a linha, nunca adivinhado pelo texto.

| Arquivo | Colunas |
| --- | --- |
| `vendas-2026-12-01-a-2026-12-26.csv` | Pedido; Concluído em; Recebimento; Forma de pagamento; Situação do pagamento; Faturamento bruto; Descontos; Receita de vendas; Taxa de entrega; Total |
| `despesas-….csv` | Data; Nome; Categoria; Valor; Descrição |
| `resumo-….csv` | Indicador; Período; Período anterior; Diferença; Variação (%) |

Uma linha por pedido ou despesa, do mais antigo ao mais novo, sem linha de total no fim: ela seria somada junto. A rota é `GET /admin/financeiro/exportar?relatorio=vendas|despesas|resumo`, com os mesmos parâmetros de período da tela.

## 4. Escolhas

| Escolha | Por quê | Preço |
| --- | --- | --- |
| Venda conta quando é concluída, mesmo com o pagamento por marcar | É a regra do pedido, e a mesma do início do painel | Quem esquece de marcar vê a venda no total. O arquivo diz "A receber" |
| Pedido concluído que volta uma etapa sai da conta; ao ser concluído de novo, entra no dia novo | O banco guarda uma data de conclusão só | Corrigir um pedido antigo muda o mês em que ele aparece |
| As oito categorias são fixas | São as do pedido, e o gráfico por categoria fica comparável | Categoria própria entra em "Outros", com o nome dizendo o que é |
| Uma data só por despesa, sem data futura | O pedido tem um campo de data, e o resultado é do que já aconteceu | Conta a pagar é lançada no dia em que é paga |
| Despesa que se repete é lançada a cada mês | Repetição automática não foi pedida | Doze lançamentos de aluguel por ano |
| O arquivo de vendas não leva nome nem telefone do cliente | Ele sai do sistema e costuma ser repassado | Quem precisar do nome abre o pedido pelo número |
| A semana começa na segunda | Deixa o fim de semana, que é o forte do restaurante, junto | Difere do calendário que começa no domingo |
| Três arquivos, e não um só | Cada um vira uma tabela limpa no Excel | Três toques para baixar tudo |

## 5. O que fica para as próximas fases

**Para fechar esta fase, com o dono**

- Abrir os três arquivos no Excel em português. O conteúdo já bate com as somas feitas à mão, mas nenhum outro programa prova o que o Excel faz com ele.

**Limites conhecidos**

- O arquivo do resumo não diz dentro dele quais datas foram comparadas. A tela diz.
- O período vai até um ano, e não há comparação de mais de dois períodos.
- Não há conta a pagar, despesa repetida, foto de nota nem controle de caixa. Nenhum foi pedido.
- A tela de clientes ainda escreve as contagens sem ponto de milhar.
- Com o contraste forçado do sistema ligado, o item atual do menu do painel não se destaca dos outros.

**Fase 7, testes e publicação**

- Baixar um arquivo grande com a loja na Vercel, onde valem os limites de tempo e de tamanho.
- Ainda sem prova: celular de verdade, leitor de tela, Safari e Firefox.
