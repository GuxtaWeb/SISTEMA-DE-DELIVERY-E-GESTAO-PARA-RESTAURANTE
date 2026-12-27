// Um mês de exemplo e tudo o que ele tem de mostrar, somado à mão. Nada aqui sai
// do código que está sendo provado: ao mudar uma linha, refaça as contas no papel.
//
// Usa 2007 e a virada para 2008. São Paulo está em -03 até 13/10/2007 e em -02
// dali até fevereiro de 2008.

/** Marca os pedidos. As despesas são achadas pelo id, porque o nome é da prova. */
export const MARK = "prova-mes-2007";
const EXPENSE_ID = "20070000-0000-4000-8000-";

type Row = [
  status: "completed" | "cancelled" | "out",
  at: string,
  fulfillment: "delivery" | "pickup",
  payment: "pix" | "cash" | "card",
  paid: "paid" | "pending",
  gross: number,
  discount: number,
  fee: number,
  items?: [name: string, quantity: number, price: number, off: number, option?: number][],
];

const orders: Row[] = [
  // Outubro: 120,00 − 5,00 = 115,00; mais 10,00 de taxa.
  ["completed", "2007-10-10T15:00:00-03:00", "delivery", "cash", "paid", 10000, 0, 1000],
  ["completed", "2007-10-31T23:59:59.999999-02:00", "pickup", "pix", "paid", 2000, 500, 0],

  // Novembro. A primeira é a meia-noite em ponto; a última, o último segundo.
  ["completed", "2007-11-01T00:00:00-02:00", "delivery", "pix", "paid", 5000, 0, 500,
    [["Pastel de queijo", 2, 2500, 0]]],
  ["completed", "2007-11-01T12:30:00-02:00", "pickup", "cash", "paid", 3250, 250, 0,
    [["Pão de maçã", 1, 3250, 250]]],
  // Um antes e outro depois da mesma meia-noite: dias 9 e 10.
  ["completed", "2007-11-09T23:59:59.999999-02:00", "delivery", "card", "paid", 8000, 1000, 700,
    [["Moqueca", 2, 4000, 500]]],
  ["completed", "2007-11-10T00:00:30-02:00", "delivery", "pix", "pending", 4590, 0, 500,
    [["Pastel de queijo", 1, 2500, 0], ["Suco", 1, 2090, 0]]],
  ["completed", "2007-11-15T19:45:00-02:00", "pickup", "card", "paid", 12000, 2000, 0,
    [["Moqueca", 4, 3000, 500]]],
  // Cada pastel leva um adicional de 5,00.
  ["completed", "2007-11-20T20:10:00-02:00", "delivery", "cash", "pending", 6000, 0, 650,
    [["Pastel de queijo", 2, 2500, 0, 500]]],
  ["completed", "2007-11-30T23:59:59-02:00", "delivery", "pix", "paid", 3735, 35, 500,
    [["Suco", 1, 3735, 35]]],
  // Só contados, e o que ainda está na rua nem isso.
  ["cancelled", "2007-11-20T18:00:00-02:00", "delivery", "pix", "paid", 9999, 0, 500],
  ["cancelled", "2007-11-30T23:59:59.999999-02:00", "pickup", "cash", "pending", 7777, 0, 0],
  ["out", "2007-11-21T18:00:00-02:00", "delivery", "card", "pending", 50000, 0, 500],

  // Dezembro começa à meia-noite; o ano vira entre as duas últimas.
  ["completed", "2007-12-01T00:00:00-02:00", "delivery", "pix", "paid", 1000, 0, 100],
  ["completed", "2007-12-31T23:59:59.999999-02:00", "delivery", "pix", "paid", 9000, 0, 900],
  ["completed", "2008-01-01T00:00:00-02:00", "delivery", "cash", "paid", 7000, 0, 700],
];

const expenses: [day: string, category: string, cents: number, name: string, description?: string][] = [
  ["2007-10-31", "rent", 15000, "Aluguel da cozinha"],
  ["2007-11-01", "rent", 15000, "Aluguel da cozinha"],
  ["2007-11-05", "ingredients", 6240, "Pão, queijo e maçã", 'Fornecedor "Zé & Cia"; entrega às 7h'],
  ["2007-11-12", "other", 200, "=1+1"],
  ["2007-11-12", "water", 3510, "Conta de água", "Primeira linha\nSegunda linha"],
  ["2007-11-20", "packaging", 1825, "Embalagens; sacolas"],
  ["2007-11-30", "marketing", 4000, 'Folheto "promoção"', "-10% na segunda"],
  ["2007-12-01", "energy", 500, "Luz"],
  ["2007-12-31", "staff", 1500, "Diária"],
  ["2008-01-01", "staff", 300, "Vale-transporte"],
];

const json = (value: unknown) => `$prova$${JSON.stringify(value)}$prova$::jsonb`;

export const cleanSql = `delete from public.orders where customer_name = '${MARK}';
  delete from public.expenses where id::text like '${EXPENSE_ID}%';`;

/** Quantas linhas da prova há no banco: depois da limpeza, zero. */
export const countSql = `select (select count(*) from public.orders where customer_name = '${MARK}')
  + (select count(*) from public.expenses where id::text like '${EXPENSE_ID}%');`;

export const seedSql = `begin;
  with rows as (
    select gen_random_uuid() as id, o, (o->>1)::timestamptz as at, o->>2 = 'delivery' as goes
    from jsonb_array_elements(${json(orders)}) as o
  ), saved as (
    insert into public.orders (id, idempotency_key, customer_name, customer_phone, delivery_zone_name,
      address_cep, address_street, address_number, address_neighborhood, status, completed_at, cancelled_at,
      created_at, fulfillment, payment_method, payment_status,
      subtotal_cents, discount_cents, delivery_fee_cents, total_cents)
    select id, gen_random_uuid(), '${MARK}', '11900000001', case when goes then 'Centro' end,
      case when goes then '01001000' end, case when goes then 'Rua' end, case when goes then '1' end,
      case when goes then 'Centro' end, (o->>0)::public.order_status,
      case when o->>0 = 'completed' then at end, case when o->>0 = 'cancelled' then at end,
      at - interval '40 minutes', (o->>2)::public.order_fulfillment, (o->>3)::public.payment_method,
      (o->>4)::public.payment_status, (o->>5)::int, (o->>6)::int, (o->>7)::int,
      (o->>5)::int - (o->>6)::int + (o->>7)::int
    from rows returning id
  ), items as (
    insert into public.order_items (id, order_id, name, quantity, unit_price_cents, unit_discount_cents)
    select md5(rows.id::text || i.position)::uuid, rows.id,
      i.item->>0, (i.item->>1)::int, (i.item->>2)::int, (i.item->>3)::int
    from rows cross join lateral jsonb_array_elements(coalesce(o->8, '[]')) with ordinality as i (item, position)
    returning id
  )
  insert into public.order_item_options (order_item_id, group_name, kind, name, price_cents, quantity)
  select md5(rows.id::text || i.position)::uuid, 'Adicionais', 'extra', 'Catupiry', (i.item->>4)::int, 1
  from rows cross join lateral jsonb_array_elements(coalesce(o->8, '[]')) with ordinality as i (item, position)
  where i.item->>4 is not null;
  insert into public.expenses (id, spent_on, category, amount_cents, name, description)
  select ('${EXPENSE_ID}' || lpad(position::text, 12, '0'))::uuid, (e->>0)::date,
    (e->>1)::public.expense_category, (e->>2)::int, e->>3, e->>4
  from jsonb_array_elements(${json(expenses)}) with ordinality as rows (e, position);
  commit;`;

/* O que a tela de novembro, comparada com outubro, tem de dizer. */

/*
 * Bruto:     50,00 + 32,50 + 80,00 + 45,90 + 120,00 + 60,00 + 37,35 = 425,75
 * Descontos:          2,50 + 10,00          + 20,00          + 0,35 =  32,85
 * Receita:                                          425,75 −  32,85 = 392,90
 * Taxas:      5,00         +  7,00 +  5,00          + 6,50  + 5,00  =  28,50
 * Despesas: 150,00 + 62,40 + 2,00 + 35,10 + 18,25 + 40,00           = 307,75
 * Resultado:                             392,90 + 28,50 − 307,75    = 113,65
 * Ticket:                                   392,90 ÷ 7 = 56,128...  =  56,13
 */
export const FIGURES = [
  ["Faturamento bruto", "R$ 425,75"],
  ["Descontos", "R$ 32,85"],
  ["Vendas concluídas", "7"],
  ["Pedidos cancelados", "2"],
  ["Ticket médio", "R$ 56,13"],
  ["Taxas de entrega", "R$ 28,50"],
  ["Despesas", "R$ 307,75"],
  ["Resultado operacional estimado", "R$ 113,65"],
];

export const MATH = [
  ["Faturamento bruto", "R$ 425,75"],
  ["menos Descontos", "R$ 32,85"],
  ["igual a Receita de vendas", "R$ 392,90"],
  ["mais Taxas de entrega", "R$ 28,50"],
  ["menos Despesas", "R$ 307,75"],
  ["igual a Resultado operacional estimado", "R$ 113,65"],
];

// Outubro: 115,00 + 10,00 − 150,00 = −25,00; ticket 115,00 ÷ 2 = 57,50.
export const COMPARISON = [
  ["Faturamento bruto", "R$ 425,75", "R$ 120,00", "+R$ 305,75", "+254,8%"],
  ["Descontos", "R$ 32,85", "R$ 5,00", "+R$ 27,85", "+557%"],
  ["Receita de vendas", "R$ 392,90", "R$ 115,00", "+R$ 277,90", "+241,7%"],
  ["Taxas de entrega", "R$ 28,50", "R$ 10,00", "+R$ 18,50", "+185%"],
  ["Despesas", "R$ 307,75", "R$ 150,00", "+R$ 157,75", "+105,2%"],
  ["Resultado operacional estimado", "R$ 113,65", "-R$ 25,00", "+R$ 138,65", "antes era negativo"],
  ["Vendas concluídas", "7", "2", "+5", "+250%"],
  ["Pedidos cancelados", "2", "0", "+2", "antes era zero"],
  ["Ticket médio", "R$ 56,13", "R$ 57,50", "-R$ 1,37", "-2,4%"],
];

/** Os dias com venda; os outros 24 ficam em zero. */
export const DAYS = [
  ["01/11", "2", "R$ 82,50", "R$ 2,50", "R$ 80,00"],
  ["09/11", "1", "R$ 80,00", "R$ 10,00", "R$ 70,00"],
  ["10/11", "1", "R$ 45,90", "R$ 0,00", "R$ 45,90"],
  ["15/11", "1", "R$ 120,00", "R$ 20,00", "R$ 100,00"],
  ["20/11", "1", "R$ 60,00", "R$ 0,00", "R$ 60,00"],
  ["30/11", "1", "R$ 37,35", "R$ 0,35", "R$ 37,00"],
];

/** 01/11/2007 foi quinta: a primeira semana começa em outubro, sem as vendas dele. */
export const WEEKS = [
  ["29/10", "2", "R$ 82,50", "R$ 2,50", "R$ 80,00"],
  ["05/11", "2", "R$ 125,90", "R$ 10,00", "R$ 115,90"],
  ["12/11", "1", "R$ 120,00", "R$ 20,00", "R$ 100,00"],
  ["19/11", "1", "R$ 60,00", "R$ 0,00", "R$ 60,00"],
  ["26/11", "1", "R$ 37,35", "R$ 0,35", "R$ 37,00"],
];

/** As barras são em relação à maior: 135,00 ÷ 170,00 = 79,4%. */
export const PRODUCTS = [
  ["Moqueca", "6", "R$ 170,00", "43,3%"],
  ["Pastel de queijo", "5", "R$ 135,00", "34,4%"],
  ["Suco", "2", "R$ 57,90", "14,7%"],
  ["Pão de maçã", "1", "R$ 30,00", "7,6%"],
];
export const PRODUCT_BARS = [100, 79.4, 34.1, 17.6];

/** Com a taxa: 392,90 + 28,50 = 421,40. */
export const PAYMENTS = [
  ["Cartão", "2", "R$ 177,00", "42%"],
  ["Pix", "3", "R$ 147,90", "35,1%"],
  ["Dinheiro", "2", "R$ 96,50", "22,9%"],
];
export const PAYMENT_BARS = [100, 83.6, 54.5];

export const CATEGORIES = [
  ["Aluguel", "R$ 150,00", "48,7%"],
  ["Ingredientes", "R$ 62,40", "20,3%"],
  ["Marketing", "R$ 40,00", "13%"],
  ["Água", "R$ 35,10", "11,4%"],
  ["Embalagens", "R$ 18,25", "5,9%"],
  ["Outros", "R$ 2,00", "0,6%"],
];
export const CATEGORY_BARS = [100, 41.6, 26.7, 23.4, 12.2, 1.3];

/* O ano: 115,00 + 392,90 + 100,00 = 607,90, e nada nos outros nove meses. */
export const YEAR_MONTHS = [
  ["out/2007", "2", "R$ 120,00", "R$ 5,00", "R$ 115,00"],
  ["nov/2007", "7", "R$ 425,75", "R$ 32,85", "R$ 392,90"],
  ["dez/2007", "2", "R$ 100,00", "R$ 0,00", "R$ 100,00"],
];
export const YEAR_FIGURES = [
  ["Faturamento bruto", "R$ 645,75"],
  ["Descontos", "R$ 37,85"],
  ["Vendas concluídas", "11"],
  ["Pedidos cancelados", "2"],
  ["Ticket médio", "R$ 55,26"],
  ["Taxas de entrega", "R$ 48,50"],
  ["Despesas", "R$ 477,75"],
  ["Resultado operacional estimado", "R$ 178,65"],
];

/* Os arquivos de novembro, letra por letra. */

const file = (lines: string[]) => `\uFEFF${lines.join("\r\n")}\r\n`;

/** Sem a primeira coluna: o número do pedido é o banco que dá. */
export const SALES_LINES = [
  "Concluído em;Recebimento;Forma de pagamento;Situação do pagamento;Faturamento bruto;Descontos;Receita de vendas;Taxa de entrega;Total",
  "01/11/2007 00:00;Entrega;Pix;Pago;50,00;0,00;50,00;5,00;55,00",
  "01/11/2007 12:30;Retirada;Dinheiro;Pago;32,50;2,50;30,00;0,00;30,00",
  "09/11/2007 23:59;Entrega;Cartão;Pago;80,00;10,00;70,00;7,00;77,00",
  "10/11/2007 00:00;Entrega;Pix;A receber;45,90;0,00;45,90;5,00;50,90",
  "15/11/2007 19:45;Retirada;Cartão;Pago;120,00;20,00;100,00;0,00;100,00",
  "20/11/2007 20:10;Entrega;Dinheiro;A receber;60,00;0,00;60,00;6,50;66,50",
  "30/11/2007 23:59;Entrega;Pix;Pago;37,35;0,35;37,00;5,00;42,00",
];

export const EXPENSES_FILE = file([
  "Data;Nome;Categoria;Valor;Descrição",
  "01/11/2007;Aluguel da cozinha;Aluguel;150,00;",
  '05/11/2007;Pão, queijo e maçã;Ingredientes;62,40;"Fornecedor ""Zé & Cia""; entrega às 7h"',
  "12/11/2007;'=1+1;Outros;2,00;",
  '12/11/2007;Conta de água;Água;35,10;"Primeira linha\nSegunda linha"',
  '20/11/2007;"Embalagens; sacolas";Embalagens;18,25;',
  `30/11/2007;"Folheto ""promoção""";Marketing;40,00;'-10% na segunda`,
]);

export const SUMMARY_FILE = file([
  "Indicador;Período;Período anterior;Diferença;Variação (%)",
  "Faturamento bruto;425,75;120,00;305,75;254,8",
  "Descontos;32,85;5,00;27,85;557",
  "Receita de vendas;392,90;115,00;277,90;241,7",
  "Taxas de entrega;28,50;10,00;18,50;185",
  "Despesas;307,75;150,00;157,75;105,2",
  "Resultado operacional estimado;113,65;-25,00;138,65;",
  "Vendas concluídas;7;2;5;250",
  "Pedidos cancelados;2;0;2;",
  "Ticket médio;56,13;57,50;-1,37;-2,4",
]);

/** Março e fevereiro de 2007 não têm nada. */
export const EMPTY_SUMMARY_FILE = file([
  "Indicador;Período;Período anterior;Diferença;Variação (%)",
  ...["Faturamento bruto", "Descontos", "Receita de vendas", "Taxas de entrega", "Despesas", "Resultado operacional estimado"]
    .map((name) => `${name};0,00;0,00;0,00;`),
  "Vendas concluídas;0;0;0;",
  "Pedidos cancelados;0;0;0;",
  "Ticket médio;;;;",
]);

/* Outubro, comparado com setembro, que não tem nada. */
export const OCTOBER_COMPARISON = [
  ["Faturamento bruto", "R$ 120,00", "R$ 0,00", "+R$ 120,00", "antes era zero"],
  ["Descontos", "R$ 5,00", "R$ 0,00", "+R$ 5,00", "antes era zero"],
  ["Receita de vendas", "R$ 115,00", "R$ 0,00", "+R$ 115,00", "antes era zero"],
  ["Taxas de entrega", "R$ 10,00", "R$ 0,00", "+R$ 10,00", "antes era zero"],
  ["Despesas", "R$ 150,00", "R$ 0,00", "+R$ 150,00", "antes era zero"],
  ["Resultado operacional estimado", "-R$ 25,00", "R$ 0,00", "-R$ 25,00", "antes era zero"],
  ["Vendas concluídas", "2", "0", "+2", "antes era zero"],
  ["Pedidos cancelados", "0", "0", "0", "antes era zero"],
  ["Ticket médio", "R$ 57,50", "sem venda", "—", "falta venda para comparar"],
];

/**
 * As colunas da comparação, em % da altura: de −25,00 a 392,90 são 417,90, e o
 * zero fica a 25 ÷ 417,90 = 6% do pé. Receita, taxas, despesas e resultado; em
 * cada uma, novembro e outubro. Só a última desce.
 */
export const COMPARISON_COLUMNS = [
  [94, "bottom", 6],
  [27.5, "bottom", 6],
  [6.8, "bottom", 6],
  [2.4, "bottom", 6],
  [73.6, "bottom", 6],
  [35.9, "bottom", 6],
  [27.2, "bottom", 6],
  [6, "top", 94],
];
