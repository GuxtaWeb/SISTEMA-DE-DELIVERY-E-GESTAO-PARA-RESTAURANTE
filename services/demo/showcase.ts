import type { Slide } from "@/types/showcase";
import { dishes, ingredients, particles } from "./pictures";

/** Slides de exemplo. Na Fase 5 o dono cadastra os dele pelo painel. */
export const demoShowcase: Slide[] = [
  {
    id: "x-tacho",
    sceneId: "brasa",
    eyebrow: "Da casa",
    title: ["X-Tacho", "em dobro"],
    description:
      "Dois hambúrgueres na chapa, queijo derretendo e salada crocante. Do fogo direto para a sua porta.",
    image: dishes["x-tacho"],
    ingredients: [
      { image: ingredients.tomate },
      { image: ingredients.queijo },
      { image: ingredients.alface, scale: 1.25 },
      { image: ingredients.cebola },
      { image: ingredients.picles },
      { image: ingredients.bacon, scale: 1.3 },
    ],
    particles: [particles.semente, particles.farelo],
    primary: { label: "Pedir o X-Tacho", href: "/produto/x-tacho" },
    secondary: { label: "Ver lanches", href: "/cardapio?categoria=lanches" },
  },
  {
    id: "pizza-de-calabresa",
    sceneId: "milho",
    eyebrow: "Pizzas e petiscos",
    title: ["Calabresa", "no capricho"],
    description:
      "Borda alta, mussarela de puxar e manjericão por cima. Média, grande ou família.",
    image: dishes["pizza-de-calabresa"],
    ingredients: [
      { image: ingredients.calabresa },
      { image: ingredients.cereja },
      { image: ingredients.manjericao, scale: 1.2 },
      { image: ingredients.azeitona, scale: 0.85 },
      { image: ingredients.mussarela },
      { image: ingredients.cebola },
    ],
    particles: [particles.erva, particles.farelo],
    primary: {
      label: "Escolher tamanho",
      href: "/produto/pizza-de-calabresa",
    },
    secondary: {
      label: "Ver petiscos",
      href: "/cardapio?categoria=pizzas-e-petiscos",
    },
  },
  {
    id: "cheesecake-de-goiabada",
    sceneId: "goiaba",
    eyebrow: "Doces",
    title: ["Cheesecake", "de goiabada"],
    description:
      "Creme gelado, biscoito crocante e a calda de goiaba escorrendo pela lateral.",
    image: dishes["cheesecake-de-goiabada"],
    ingredients: [
      { image: ingredients.goiaba },
      { image: ingredients.biscoito },
      { image: ingredients.goiabada },
      { image: ingredients.hortela, scale: 1.15 },
      { image: ingredients.morango },
      { image: ingredients.goiabada, scale: 0.8, rotation: 130 },
    ],
    particles: [particles["gota-goiaba"], particles.farelo],
    primary: {
      label: "Quero uma fatia",
      href: "/produto/cheesecake-de-goiabada",
    },
    secondary: { label: "Ver os doces", href: "/cardapio?categoria=doces" },
  },
  {
    id: "acai-na-tigela",
    sceneId: "acai",
    eyebrow: "Do seu jeito",
    title: ["Açaí", "na tigela"],
    description:
      "Cremoso, com banana, morango, mirtilo e granola. Monte o seu com até cinco complementos.",
    image: dishes["acai-na-tigela"],
    ingredients: [
      { image: ingredients.morango },
      { image: ingredients.banana },
      { image: ingredients.mirtilo, scale: 0.8 },
      { image: ingredients.granola },
      { image: ingredients.hortela },
      { image: ingredients.mirtilo, scale: 0.7, rotation: 140 },
    ],
    particles: [particles["gota-acai"], particles.farelo],
    primary: { label: "Montar o meu", href: "/produto/acai-na-tigela" },
    secondary: { label: "Ver açaí", href: "/cardapio?categoria=acai" },
  },
];
