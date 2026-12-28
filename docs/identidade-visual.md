# Identidade visual

**Tacho** é um nome provisório, escolhido só para o projeto ter um rosto enquanto o restaurante não informa o dele. Trocar o nome é editar um arquivo, `config/brand.ts`; o resto da identidade continua valendo.

O quadro vivo, com tudo isto funcionando, abre em `/identidade` durante o desenvolvimento.

## 1. A ideia

Um tacho de cobre fica sempre no mesmo lugar. O que muda é o que está dentro dele, e a comida acende a cena: a brasa deixa o palco quente e escuro, o milho enche tudo de amarelo, a couve traz o verde.

Isso resolve o pedido de "cores dinâmicas de acordo com o produto" com um motivo, e não com um gradiente sorteado.

A exceção é a **abertura**, que recebe quem chega à página inicial enquanto não há banner. Nela não há tacho: um hambúrguer por vez fica no meio do fogo, com luz de cinema. As cores continuam sendo as das cenas. O movimento está no [roteiro da cortina de fogo](#roteiro-da-cortina-de-fogo).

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

As cenas ficam em `lib/scenes`. O dono escolhe uma por categoria e por slide, em uma lista, e nunca precisa lidar com códigos de cor. Um produto pode ter a sua, quando a da categoria não combina com ele.

## 5. Superfícies

| Superfície | Onde | Cara |
| --- | --- | --- |
| **Palco** | Banner, topo do produto, promoções | Cena acesa, comida grande, pouco texto |
| **Comanda** | Cardápio, carrinho, checkout, acompanhamento | Papel `#FFFBF3`, tinta `#2A1A12`, ação `#A83F12`. É onde se lê, digita e paga |
| **Inox** | Painel | Cinzas frios, acento de cobre, denso e sem animação decorativa |

A loja alterna palco e comanda: impacto quando se escolhe, clareza quando se decide. O painel é propositalmente outro lugar, porque o dono passa horas nele.

- **Botões**: pílula, altura mínima de 48 px na loja e 40 px no painel.
- **Cantos**: 14 px em campos, 28 px em cards da loja, 10 px no painel.
- **Bordas**: 1 px com a cor do texto, a 14% para separar assuntos e a 50% em campos e botões, que precisam de contraste 3 para serem vistos. Sem caixa branca solta sobre fundo branco.
- **Ícones**: Lucide, traço de 1,75. Emoji não substitui ícone.

## 6. Fotos

São a parte mais importante da loja. Com fotos no mesmo ângulo e na mesma luz, qualquer prato entra no palco sem retoque.

Enquanto elas não chegam, a loja usa pratos e ingredientes em 3D feitos para este projeto, nesse mesmo ângulo e nessa mesma luz. São exemplos: não retratam a comida do restaurante e precisam sair antes de publicar.

**Prato principal, um por slide**

- Fundo transparente, em PNG ou WebP, com pelo menos 2000 px no lado maior.
- Câmera a cerca de 35° da mesa, igual em todos os pratos, com distância suficiente para não distorcer a borda.
- Luz macia vinda do alto, à esquerda. O tacho e as sombras do sistema seguem essa direção.
- Sem sombra no recorte: o sistema desenha a sombra no piso.
- Sem texto, sem logotipo, sem reflexo de parede colorida.

**Ingredientes, de 5 a 7 por prato**

- Cada um em um arquivo próprio, com fundo transparente e pelo menos 800 px.
- Ângulos variados: de lado, de cima, girado. Arquivos repetidos denunciam o truque.
- Em ordem de importância: o celular mostra os cinco primeiros, o computador mostra seis.
- Misture tamanhos: dois grandes, três médios, dois pequenos. Para uma costela: ramo de alecrim, dente de alho, pimenta, cristal de sal, lasca de lenha.

**Abertura, quatro hambúrgueres**

- As imagens ficam em `public/images/opening`; nomes, descrições e posições, em `lib/opening/acts.ts`. Um teste confere se cada arquivo existe e tem o tamanho declarado.
- As de hoje são fotos de banco de imagens, recortadas e com a luz do fogo posta depois. Não retratam a comida do restaurante, e os nomes Duplo, Bacon, Black e Combo são exemplos. A página avisa "Imagens ilustrativas". Antes de abrir a loja, elas dão lugar às fotos e aos nomes do que o restaurante vende.
- As fotos vêm da Unsplash, com a [licença gratuita](https://unsplash.com/license) deles, que permite uso comercial: Duplo, de [Eiliv Aceron](https://unsplash.com/photos/pu6b4yIlQF4); Bacon e Black, de David Foodphototasty ([Bacon](https://unsplash.com/photos/E94j3rMcxlw), [Black](https://unsplash.com/photos/X92WLoaQ1_o)); Combo, de [sk](https://unsplash.com/photos/uVPV_nV17Tw); ingredientes soltos, de [Pablo Merchán Montes](https://unsplash.com/photos/hyIE90CN6b0).
- Cada hambúrguer tem dois arquivos na mesma moldura: o recorte e a luz que o fogo joga nele. O segundo treme junto com as chamas.
- Os pedaços soltos seguem as regras dos ingredientes. Dois deles ficam grandes e fora de foco nos cantos, como em uma lente.

**Card do cardápio**

- Quadrada, 1200 px, mesmo ângulo e mesma luz. Aqui pode ter fundo.

**Com o celular** também dá: perto de uma janela, sem flash, prato sobre fundo liso de cor bem diferente da comida, zoom de 2x a cerca de um metro. Depois é só recortar.

A foto precisa mostrar o prato como ele chega ao cliente. Isso vale também para imagem gerada por computador: anunciar um prato que não corresponde ao entregue é publicidade enganosa pelo Código de Defesa do Consumidor.

## 7. Movimento

Nada se move sem motivo:

| Gesto | Duração | Onde |
| --- | --- | --- |
| **Toque** | 120 ms | Botão cede ao dedo |
| **Troca** | 240 ms | Filtro, aba, quantidade |
| **Gaveta** | 360 ms | Carrinho, busca, detalhe |
| **Viagem** | 520 ms | O prato vai do card para a página dele e volta |
| **Salto** | 820 ms | O prato pula do card para a sacola do carrinho |
| **Cortina** | 0,97 s | Abertura, uma vez por gesto |
| **Cena** | 1,7 s | Banner, uma vez por gesto |

### Roteiro da troca de cena

```text
0,00 s   o prato atual acelera para fora, inclina e perde escala
0,07     os ingredientes dele são puxados junto
0,18     o fundo começa a mudar para a próxima cena
0,36     explosão: clarão, migalhas e os novos ingredientes saindo do centro,
         cada um com direção, giro e velocidade próprios
0,42     o novo prato, que esperava desfocado ao lado, avança, passa um pouco
         do ponto e assenta
0,45     a tinta do cabeçalho vira de uma vez, para não sumir no meio-tom
0,80     os pratos vizinhos chegam às laterais
0,82     o fundo termina de mudar
0,88     título, uma linha por vez
1,04     descrição
1,14     botões
1,70     tudo assentado; o próximo gesto já pode começar
```

- Depois de assentar, os ingredientes flutuam de leve, cada um no seu ritmo.
- Um segundo toque durante a troca entra em fila e apressa a cena em curso. Do terceiro em diante, é ignorado.
- Setas, traços, arrastar com o dedo, teclado e troca automática usam a mesma sequência.
- A troca automática é a cada 7 segundos. Ela para com o botão de pausa, com o mouse ou o foco no texto e quando o banner sai da tela.
- O botão de pausa para também a flutuação: nada se mexe até a pessoa retomar ou trocar de prato.
- Com "reduzir movimento" ligado no aparelho, a cena troca em 200 ms, sem explosão, sem flutuação e sem troca automática.

Os tempos ficam em dois arquivos: `components/animations/swap-scene.ts` e, para clarão, migalhas e fundo, `components/store/banner/banner.module.css`.

### Roteiro da cortina de fogo

```text
0,00 s   uma linha de fogo acende na beirada do palco e hesita ali
0,00     quem sai começa a ser arrastado para o mesmo lado
0,40     só um décimo do palco foi descoberto
0,53     a cortina varre quase tudo de uma vez, soltando fagulhas
0,60     o próximo hambúrguer já está à mostra; nome, sombra, pedaços soltos e
         cantos vêm cada um de uma distância, e daí nasce a profundidade
0,97     tudo no lugar; as labaredas do chão se acalmam
```

- A troca automática é a cada 5 segundos, e o pavio aceso embaixo da aba mostra quanto falta. Ela para com o botão de pausa, com o mouse ou o foco no convite e quando a abertura sai da tela.
- Abas, setas, arrastar com o dedo ou o mouse, teclado e troca automática usam a mesma cortina. Um segundo toque durante a troca entra em fila e a apressa.
- O fogo é desenhado na hora pela placa de vídeo. Se o aparelho não puder, ficam as brasas paradas, e a cortina funciona sem chamas.
- Com "reduzir movimento" ligado no aparelho, o fogo vira uma imagem parada e o hambúrguer troca de uma vez, sem cortina e sem troca automática.

Os tempos ficam em `lib/opening/swap.ts`; as chamas, em `lib/opening/fire-shaders.ts`; a luz e o contraste do palco, em `components/store/opening/opening.module.css`.

### Na página do produto

O prato cresce com o tamanho escolhido. Um adicional cai dentro dele; marcar "sem tomate" faz o tomate saltar para fora. A escolha se vê antes de ler o preço.

## 8. Voz

Fala como quem serve: curto, claro, sem gritar.

| Em vez de | Escreva |
| --- | --- |
| Submeter pedido | Finalizar pedido |
| CEP inválido! | Confira o CEP: são 8 números |
| Fora da área de cobertura | Ainda não entregamos nesse endereço. Quer retirar no balcão? |
| Erro 500 | Não conseguimos carregar o cardápio. Tentar de novo |
| Seu carrinho está vazio :( | Seu carrinho está vazio. Ver o cardápio |
