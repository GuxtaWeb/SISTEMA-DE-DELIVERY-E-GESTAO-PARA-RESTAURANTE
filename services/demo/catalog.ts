import type {
  Catalog,
  Category,
  OptionGroup,
  Product,
  ProductOption,
} from "@/types/catalog";
import { dishes, ingredients } from "./pictures";

/*
 * Cardápio de EXEMPLO. Serve para a loja ter o que mostrar até o do
 * restaurante chegar; a tela avisa isso. Na Fase 3 vem do banco.
 */

const categories: Category[] = [
  {
    id: "lanches",
    slug: "lanches",
    name: "Lanches",
    description: "Carne na chapa, queijo derretendo",
    sceneId: "brasa",
  },
  {
    id: "pizzas",
    slug: "pizzas-e-petiscos",
    name: "Pizzas e petiscos",
    description: "Para dividir, ou não",
    sceneId: "milho",
  },
  {
    id: "horta",
    slug: "da-horta",
    name: "Da horta",
    description: "Verde, crocante e leve",
    sceneId: "couve",
  },
  {
    id: "doces",
    slug: "doces",
    name: "Doces",
    description: "Sempre cabe mais um",
    sceneId: "goiaba",
  },
  {
    id: "acai",
    slug: "acai",
    name: "Açaí",
    description: "Cremoso e do seu jeito",
    sceneId: "acai",
  },
  {
    id: "bebidas",
    slug: "bebidas",
    name: "Bebidas",
    description: "Geladas de verdade",
    sceneId: "mare",
  },
  {
    id: "combos",
    slug: "combos",
    name: "Combos",
    description: "Refeição completa por menos",
    sceneId: "brasa",
  },
];

const option = (
  id: string,
  name: string,
  priceCents = 0,
  changes: Partial<ProductOption> = {},
): ProductOption => ({
  id,
  name,
  priceCents,
  maxQuantity: 1,
  isAvailable: true,
  image: null,
  ...changes,
});

const sizes = (id: string, options: ProductOption[]): OptionGroup => ({
  id,
  kind: "size",
  name: "Tamanho",
  minSelect: 1,
  maxSelect: 1,
  options,
});

const extras = (
  id: string,
  name: string,
  maxSelect: number,
  options: ProductOption[],
  minSelect = 0,
): OptionGroup => ({ id, kind: "extra", name, minSelect, maxSelect, options });

const removals = (
  id: string,
  choices: Record<string, ProductOption["image"]>,
): OptionGroup => ({
  id,
  kind: "removal",
  name: "Quer tirar algo?",
  minSelect: 0,
  maxSelect: Object.keys(choices).length,
  options: Object.entries(choices).map(([name, image], index) =>
    option(`${id}-${index + 1}`, name, 0, { image }),
  ),
});

/** O mesmo grupo serve a todos os lanches, como vai ser no painel. */
const burgerExtras = extras("extras-lanche", "Adicionais", 5, [
  option("bacon", "Bacon", 600, { maxQuantity: 2, image: ingredients.bacon }),
  option("queijo", "Queijo", 450, {
    maxQuantity: 2,
    image: ingredients.queijo,
  }),
  option("ovo", "Ovo", 300, { maxQuantity: 2 }),
  option("carne", "Mais um hambúrguer", 900),
]);

const burgerRemovals = removals("sem-lanche", {
  "Sem cebola roxa": ingredients.cebola,
  "Sem tomate": ingredients.tomate,
  "Sem alface": ingredients.alface,
});

const drinkRemovals = removals("sem-bebida", {
  "Sem gelo": null,
  "Menos doce": null,
});

const drinkChoice = extras(
  "bebida-combo",
  "Escolha a bebida",
  1,
  [
    option("combo-limonada", "Limonada suíça, 400 ml"),
    option("combo-maracuja", "Suco de maracujá, 400 ml", 0, {
      isAvailable: false,
    }),
  ],
  1,
);

const product = (
  slug: keyof typeof dishes,
  categoryId: string,
  name: string,
  description: string,
  priceCents: number,
  changes: Partial<Product> = {},
): Product => ({
  id: slug,
  slug,
  categoryId,
  name,
  description,
  sceneId: categories.find(({ id }) => id === categoryId)!.sceneId,
  image: dishes[slug],
  priceCents,
  promoPriceCents: null,
  badge: null,
  isAvailable: true,
  isFeatured: false,
  isBestSeller: false,
  optionGroups: [],
  comboItems: [],
  ...changes,
});

const products: Product[] = [
  product(
    "x-tacho",
    "lanches",
    "X-Tacho",
    "Dois hambúrgueres, queijo em dobro, alface, tomate e cebola roxa no pão com gergelim.",
    3490,
    {
      badge: "Da casa",
      isBestSeller: true,
      optionGroups: [burgerExtras, burgerRemovals],
    },
  ),
  product(
    "x-bacon",
    "lanches",
    "X-Bacon",
    "Hambúrguer, bacon em tiras, queijo, tomate e alface.",
    3290,
    {
      promoPriceCents: 2790,
      optionGroups: [burgerExtras, burgerRemovals],
    },
  ),
  product(
    "pizza-de-calabresa",
    "pizzas",
    "Pizza de calabresa",
    "Calabresa fatiada, mussarela, azeitona, cebola roxa e manjericão.",
    4490,
    {
      isBestSeller: true,
      optionGroups: [
        sizes("tamanho-pizza", [
          option("pizza-media", "Média, 6 fatias"),
          option("pizza-grande", "Grande, 8 fatias", 1400),
          option("pizza-familia", "Família, 12 fatias", 2600),
        ]),
        extras("borda", "Borda recheada", 1, [
          option("borda-requeijao", "Requeijão", 900),
          option("borda-cheddar", "Cheddar", 900),
        ]),
        removals("sem-pizza", {
          "Sem cebola roxa": ingredients.cebola,
          "Sem azeitona": ingredients.azeitona,
        }),
      ],
    },
  ),
  product(
    "coxinha",
    "pizzas",
    "Coxinha de frango",
    "Três unidades de massa de batata com frango desfiado e requeijão.",
    1890,
    {
      promoPriceCents: 1490,
      isBestSeller: true,
      optionGroups: [
        extras("molhos", "Molhos", 2, [
          option("molho-pimenta", "Pimenta"),
          option("molho-verde", "Maionese verde", 200),
        ]),
      ],
    },
  ),
  product(
    "batata-frita",
    "pizzas",
    "Batata frita",
    "Palito grosso, casquinha crocante e sal na medida.",
    1690,
    {
      isBestSeller: true,
      optionGroups: [
        sizes("tamanho-batata", [
          option("batata-individual", "Individual"),
          option("batata-dividir", "Para dividir", 1000),
        ]),
        extras("cobertura", "Por cima", 2, [
          option("cheddar-bacon", "Cheddar e bacon", 900, {
            image: ingredients.bacon,
          }),
          option("queijo-ralado", "Queijo ralado", 500),
        ]),
      ],
    },
  ),
  product(
    "tigela-da-horta",
    "horta",
    "Tigela da horta",
    "Alface, tomate-cereja, pepino, milho, ovo cozido e cebola roxa.",
    2890,
    {
      badge: "Vegetariano",
      isFeatured: true,
      optionGroups: [
        extras(
          "molho-tigela",
          "Escolha o molho",
          1,
          [
            option("mostarda-mel", "Mostarda e mel"),
            option("limao-ervas", "Limão e ervas"),
            option("iogurte-hortela", "Iogurte com hortelã"),
          ],
          1,
        ),
        extras("extras-tigela", "Adicionais", 3, [
          option("frango", "Frango grelhado", 900),
          option("ovo-cozido", "Ovo cozido", 300, { maxQuantity: 2 }),
        ]),
      ],
    },
  ),
  product(
    "burger-da-horta",
    "horta",
    "Burger da horta",
    "Hambúrguer de grão-de-bico com milho e ervilha, tomate, cebola roxa e alface.",
    3190,
    { badge: "Vegetariano", optionGroups: [burgerRemovals] },
  ),
  product(
    "cheesecake-de-goiabada",
    "doces",
    "Cheesecake de goiabada",
    "Creme de queijo gelado sobre biscoito crocante, com calda de goiabada.",
    1990,
    { promoPriceCents: 1590 },
  ),
  product(
    "caixa-de-brigadeiros",
    "doces",
    "Caixa de brigadeiros",
    "Quatro unidades enroladas à mão. Você escolhe os sabores.",
    1490,
    {
      isBestSeller: true,
      optionGroups: [
        extras(
          "sabores",
          "Escolha 4 sabores",
          4,
          [
            option("tradicional", "Tradicional", 0, { maxQuantity: 4 }),
            option("morango", "Morango", 0, { maxQuantity: 4 }),
            option("meio-amargo", "Meio amargo", 0, { maxQuantity: 4 }),
            option("coco", "Coco", 0, { maxQuantity: 4, isAvailable: false }),
          ],
          4,
        ),
      ],
    },
  ),
  product(
    "pudim-de-leite",
    "doces",
    "Pudim de leite",
    "Inteiro, liso e com bastante calda. Serve 8 pessoas.",
    5490,
    { isFeatured: true },
  ),
  product(
    "acai-na-tigela",
    "acai",
    "Açaí na tigela",
    "Açaí batido com banana, coberto com morango, mirtilo, banana e granola.",
    1890,
    {
      isBestSeller: true,
      optionGroups: [
        sizes("tamanho-acai", [
          option("acai-300", "300 ml"),
          option("acai-500", "500 ml", 700),
          option("acai-700", "700 ml", 1200),
        ]),
        extras("complementos", "Complementos", 5, [
          option("leite-em-po", "Leite em pó", 300, { maxQuantity: 2 }),
          option("leite-condensado", "Leite condensado", 250, {
            maxQuantity: 2,
          }),
          option("pacoca", "Paçoca", 300, { maxQuantity: 2 }),
          option("mais-granola", "Mais granola", 200, {
            image: ingredients.granola,
          }),
          option("mais-morango", "Mais morango", 400, {
            image: ingredients.morango,
          }),
        ]),
      ],
    },
  ),
  product(
    "vitamina-de-acai",
    "acai",
    "Vitamina de açaí",
    "Açaí batido com leite e morango, 400 ml.",
    1690,
    { optionGroups: [drinkRemovals] },
  ),
  product(
    "limonada-suica",
    "bebidas",
    "Limonada suíça",
    "Limão batido com casca, leite condensado e muito gelo.",
    1190,
    {
      isFeatured: true,
      optionGroups: [
        sizes("tamanho-limonada", [
          option("limonada-copo", "Copo, 400 ml"),
          option("limonada-jarra", "Jarra, 1 litro", 1300),
        ]),
        drinkRemovals,
      ],
    },
  ),
  product(
    "suco-de-maracuja",
    "bebidas",
    "Suco de maracujá",
    "Polpa da fruta batida na hora, 400 ml.",
    1190,
    { isAvailable: false, optionGroups: [drinkRemovals] },
  ),
  product(
    "combo-x-tacho",
    "combos",
    "Combo X-Tacho",
    "X-Tacho, batata frita individual e uma bebida de 400 ml.",
    5490,
    {
      optionGroups: [drinkChoice, burgerExtras, burgerRemovals],
      comboItems: [
        { productId: "x-tacho", quantity: 1 },
        { productId: "batata-frita", quantity: 1 },
        { productId: "limonada-suica", quantity: 1 },
      ],
    },
  ),
  product(
    "noite-de-pizza",
    "combos",
    "Noite de pizza",
    "Uma pizza média de calabresa e duas limonadas de 400 ml.",
    5990,
    {
      sceneId: "milho",
      comboItems: [
        { productId: "pizza-de-calabresa", quantity: 1 },
        { productId: "limonada-suica", quantity: 2 },
      ],
    },
  ),
];

export const demoCatalog: Catalog = { categories, products };
