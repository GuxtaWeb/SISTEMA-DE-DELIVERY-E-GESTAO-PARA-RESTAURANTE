# Identidade visual

**Tacho** é um nome provisório, escolhido só para o projeto ter um rosto enquanto o restaurante não informa o dele. Trocar o nome é editar um arquivo, `config/brand.ts`; o resto da identidade continua valendo.

O quadro vivo, com tudo isto funcionando, abre em `/identidade` durante o desenvolvimento.

## 1. A ideia

Um tacho de cobre fica sempre no mesmo lugar. O que muda é o que está dentro dele, e a comida acende a cena: a brasa deixa o palco quente e escuro, o milho enche tudo de amarelo, a couve traz o verde.

Isso resolve o pedido de "cores dinâmicas de acordo com o produto" com um motivo, e não com um gradiente sorteado.

### O que veio da referência e o que é nosso

| Da referência | Nosso |
| --- | --- |
| Palco com brilho atrás do produto e piso escuro | Tacho de cobre como objeto fixo da marca |
| Título enorme centralizado embaixo do produto | Letra em caixa mista, com fonte própria |
| Uma paleta por produto | Seis cenas com nomes e usos de comida brasileira |
| Ingredientes soltos ao redor | Ingredientes em imagens individuais, movidos por código |
| Ritmo da transição, medido quadro a quadro | Coreografia da explosão |

Nome, logotipo, textos, imagens e fontes do Zuná não são usados. As capturas ficam em `references/`, fora do Git.

## 2. Marca

O símbolo é o tacho visto de cima: duas alças, a borda e uma espiral de colher no centro. A cor do centro acompanha a cena. Funciona em 16 px, no ícone da aba, e em uma cor só, na nota impressa.

- Respiro mínimo em volta: a largura de uma alça.
- Tamanho mínimo: 16 px para o símbolo, 72 px de largura com o nome.
- Não girar, não contornar, não aplicar sombra.

## 3. Letras

| Papel | Fonte | Uso |
| --- | --- | --- |
| Voz | **Dela Gothic One** | Títulos, nome da marca, número do pedido. Nunca em texto corrido |
| Texto | **Figtree** | Todo o resto. Preços e tabelas com algarismos de mesma largura |

A Dela Gothic One tem o peso de letreiro pintado, com curvas de cozinha e não de escritório. O título se ajusta à linha mais longa: "Costela na brasa" e "Pão de queijo recheado" ocupam o palco sem cortar no celular.

## 4. Cenas

| Cena | Para | Palco | Fundo | Luz | Destaque | Texto no palco | Destaque no palco |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Brasa | Carnes, lanches, assados | `#170B07` | `#6E1E0A` | `#FF7A2B` | `#FF8A3D` | 17,3 | 8,2 |
| Milho | Massas, queijos, salgados | `#FFC42E` | `#FFB01F` | `#FFF1B8` | `#9E1F08` | 10,4 | 5,0 |
| Couve | Saladas, vegetarianos | `#0B2015` | `#14532E` | `#7DBB57` | `#FF93A5` | 15,4 | 8,1 |
| Goiaba | Doces, frutas | `#FF9AA4` | `#F97C8B` | `#FFE0DA` | `#0E4F34` | 7,7 | 4,8 |
| Açaí | Açaí, sobremesas geladas | `#180A24` | `#45196B` | `#A768DC` | `#FFC42E` | 16,8 | 11,9 |
| Maré | Peixes, bebidas | `#06202E` | `#0B4F6C` | `#5CC3D3` | `#FFA24A` | 15,4 | 8,4 |

As duas últimas colunas são o contraste. O mínimo para leitura confortável é 4,5; o texto principal precisa de 7. Um teste automático barra qualquer cena nova que não passe.

As cenas ficam em `lib/scenes`. O dono escolhe uma por categoria ou por slide, em uma lista, e nunca precisa lidar com códigos de cor.

## 5. Superfícies

| Superfície | Onde | Cara |
| --- | --- | --- |
| **Palco** | Banner, topo do produto, promoções | Cena acesa, comida grande, pouco texto |
| **Comanda** | Cardápio, carrinho, checkout, acompanhamento | Papel `#FFFBF3`, tinta `#2A1A12`, ação `#A83F12`. É onde se lê, digita e paga |
| **Inox** | Painel | Cinzas frios, acento de cobre, denso e sem animação decorativa |

A loja alterna palco e comanda: impacto quando se escolhe, clareza quando se decide. O painel é propositalmente outro lugar, porque o dono passa horas nele.

- **Botões**: pílula, altura mínima de 48 px na loja e 40 px no painel.
- **Cantos**: 14 px em campos, 28 px em cards da loja, 10 px no painel.
- **Bordas**: 1 px com a cor do texto a 14%. Sem caixa branca solta sobre fundo branco.
- **Ícones**: Lucide, traço de 1,75. Emoji não substitui ícone.

## 6. Fotos

São a parte mais importante da loja. Com fotos no mesmo ângulo e na mesma luz, qualquer prato entra no palco sem retoque.

**Prato principal, um por slide**

- Fundo transparente, em PNG ou WebP, com pelo menos 2000 px no lado maior.
- Câmera a cerca de 35° da mesa, igual em todos os pratos, com distância suficiente para não distorcer a borda.
- Luz macia vinda do alto, à esquerda. O tacho e as sombras do sistema seguem essa direção.
- Sem sombra no recorte: o sistema desenha a sombra no piso.
- Sem texto, sem logotipo, sem reflexo de parede colorida.

**Ingredientes, de 5 a 7 por prato**

- Cada um em um arquivo próprio, com fundo transparente e pelo menos 800 px.
- Ângulos variados: de lado, de cima, girado. Arquivos repetidos denunciam o truque.
- Misture tamanhos: dois grandes, três médios, dois pequenos. Para uma costela: ramo de alecrim, dente de alho, pimenta, cristal de sal, lasca de lenha.

**Card do cardápio**

- Quadrada, 1200 px, mesmo ângulo e mesma luz. Aqui pode ter fundo.

**Com o celular** também dá: perto de uma janela, sem flash, prato sobre fundo liso de cor bem diferente da comida, zoom de 2x a cerca de um metro. Depois é só recortar.

A foto precisa mostrar o prato como ele chega ao cliente. Isso vale também para imagem gerada por computador: anunciar um prato que não corresponde ao entregue é publicidade enganosa pelo Código de Defesa do Consumidor.

## 7. Movimento

Nada se move sem motivo. São quatro gestos:

| Gesto | Duração | Onde |
| --- | --- | --- |
| **Toque** | 120 ms | Botão cede ao dedo |
| **Troca** | 240 ms | Filtro, aba, quantidade |
| **Gaveta** | 360 ms | Carrinho, busca, detalhe |
| **Cena** | 1,7 s | Banner, uma vez por gesto |

### Roteiro da troca de cena, para a Fase 2

```text
0,00 s   as setas travam; o prato atual acelera para fora e perde escala
0,10     os ingredientes dele são puxados junto
0,18     o fundo começa a mudar para a próxima cena
0,35     explosão: os novos ingredientes saem do centro, cada um com direção,
         giro e velocidade próprios; os maiores passam na frente do prato
0,53     o novo prato entra do outro lado, passa um pouco do ponto e assenta
0,82     o fundo termina de mudar
0,90     título, uma linha por vez
1,05     descrição
1,15     botões
1,70     tudo assentado; as setas liberam
```

- Depois de assentar, os ingredientes flutuam de leve, cada um no seu ritmo.
- Um segundo toque durante a troca entra em fila. Do terceiro em diante, é ignorado.
- Setas, arrastar com o dedo, teclado e troca automática usam a mesma sequência.
- Com "reduzir movimento" ligado no aparelho, a cena troca em 200 ms, sem explosão, sem flutuação e sem troca automática.

## 8. Voz

Fala como quem serve: curto, claro, sem gritar.

| Em vez de | Escreva |
| --- | --- |
| Submeter pedido | Finalizar pedido |
| CEP inválido! | Confira o CEP: são 8 números |
| Fora da área de cobertura | Ainda não entregamos nesse endereço. Quer retirar no balcão? |
| Erro 500 | Não conseguimos carregar o cardápio. Tentar de novo |
| Seu carrinho está vazio :( | Seu carrinho está vazio. Ver o cardápio |
