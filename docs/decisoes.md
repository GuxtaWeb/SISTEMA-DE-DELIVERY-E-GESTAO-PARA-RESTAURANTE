# Decisões de arquitetura

Cada registro diz o problema, a escolha, o que foi descartado e o preço que se paga. Quando uma decisão mudar, o registro antigo recebe "Substituída por" e o novo entra no fim.

Todas: **aceitas em 22/12/2026**, na Fase 1.

## 1. Um aplicativo só para loja e painel

- **Problema.** Loja e painel têm públicos e visuais diferentes, mas os mesmos dados.
- **Decisão.** Um projeto Next.js com as duas áreas e um projeto Supabase.
- **Descartado.** Dois aplicativos: dobraria deploy, variáveis e versões, para um único restaurante e uma única pessoa cuidando.
- **Preço.** Um deploy com erro afeta as duas áreas. Os testes antes de publicar cobrem isso.

## 2. Dois layouts raiz

- **Problema.** A loja é escura, colorida e cheia de movimento; o painel é claro, denso e quieto. Um layout comum misturaria fontes, estilos e JavaScript.
- **Decisão.** `app/(store)/layout.tsx` e `app/admin/layout.tsx` são raízes separadas, cada uma com seu tema no `<html>`.
- **Descartado.** Layout único com tema trocado por classe: diálogos e menus, que o navegador desenha fora da árvore, herdariam o tema errado, e o cliente baixaria código do painel.
- **Preço.** Ir da loja ao painel recarrega a página. O cliente nunca faz esse caminho.

## 3. O banco cria o pedido

- **Problema.** O preço definitivo não pode depender do navegador, e um pedido são várias tabelas que precisam ser gravadas juntas.
- **Decisão.** Uma função SQL, `create_order`, relê preços e regras, calcula e grava em uma transação. Só a chave secreta do servidor pode executá-la.
- **Descartado.** Calcular na Server Action e gravar tabela por tabela: entre a leitura e a gravação o preço pode mudar, e uma falha no meio deixaria pedido sem itens.
- **Preço.** Regra de negócio em SQL é menos familiar. Fica em um arquivo de migration comentado e com testes próprios.

## 4. Centavos inteiros, conta em dois lugares

- **Problema.** Conta com vírgula erra: `0.1 + 0.2` não dá `0.3`. E o carrinho precisa mostrar o total sem esperar o servidor.
- **Decisão.** Inteiros em centavos de ponta a ponta. O TypeScript calcula a prévia; o SQL calcula o valor que vale.
- **Descartado.** Pedir o total ao servidor a cada clique: lento no 4G.
- **Preço.** A mesma conta existe duas vezes. Um teste roda os mesmos casos nas duas e falha se divergirem.

## 5. O cliente confirma de novo quando o total muda

- **Problema.** O carrinho pode ficar horas aberto enquanto o dono muda preços.
- **Decisão.** O navegador manda o total que mostrou. Se o do servidor for outro, nada é gravado e o cliente vê o novo valor.
- **Descartado.** Gravar com o valor novo em silêncio: cobraria algo que a pessoa não viu.
- **Preço.** Um toque a mais em um caso raro.

## 6. Cliente sem cadastro

- **Problema.** Criar senha atrasa quem só quer pedir, mas ninguém pode ver o pedido dos outros.
- **Decisão.** O link do pedido leva um código aleatório. Quem tem o link acompanha aquele pedido e só ele.
- **Descartado.** Consulta por telefone: bastaria saber o número de alguém para ver pedidos e endereço. Login por SMS: custo por mensagem e um passo a mais.
- **Preço.** Quem perde o link depende do restaurante. O aparelho guarda os últimos pedidos para reduzir isso.

## 7. Dois canais de tempo real

- **Problema.** O painel precisa dos dados do pedido na hora; o cliente só pode saber do seu.
- **Decisão.** O administrador escuta a tabela, sob a RLS. O cliente escuta um canal com o código do pedido, que só diz "mudou"; os dados vêm do servidor. As duas telas também consultam a cada 30 s.
- **Descartado.** Abrir a tabela de pedidos para visitantes com filtro por código: um erro na política vazaria todos os pedidos.
- **Preço.** Uma consulta extra por mudança.

## 8. Páginas prontas, atualizadas por etiqueta

- **Problema.** A loja precisa abrir rápido sempre, e a mudança de preço precisa aparecer na hora.
- **Decisão.** `use cache` com `cacheTag` nas leituras públicas e `updateTag` ao salvar no painel.
- **Descartado.** Consultar o banco a cada visita: mais lento, mais caro e fora do ar junto com o banco. Atualizar a cada X minutos: preço velho na tela.
- **Preço.** Mudança feita direto no banco, fora do painel, não aparece sozinha.

## 9. Desconto é preço promocional

- **Problema.** O financeiro pede "descontos concedidos", mas o pedido não descreve cupons.
- **Decisão.** Desconto é a diferença entre o preço normal e o promocional, gravada em cada item.
- **Descartado.** Cupons e fidelidade: não foram pedidos.
- **Preço.** Desconto dado por telefone precisa ser lançado como preço promocional.

## 10. Grupos de opções reaproveitáveis

- **Problema.** Trinta lanches com os mesmos dez adicionais.
- **Decisão.** O grupo existe uma vez e é ligado aos produtos.
- **Descartado.** Copiar opções em cada produto: trezentos cadastros, e subir o preço do bacon viraria trinta edições.
- **Preço.** Editar um grupo afeta todos os produtos ligados. O painel mostra quais são antes de salvar.

## 11. GSAP no banner, Motion no resto

- **Problema.** A explosão precisa de dezenas de movimentos sincronizados; o resto da interface precisa de reações curtas.
- **Decisão.** GSAP só no palco do banner e no voo até o carrinho. Motion em diálogos, listas e botões. Nunca os dois no mesmo elemento.
- **Descartado.** Só Motion: coordenar a sequência inteira seria frágil. Só GSAP: entrada e saída de componentes React exigiriam código manual.
- **Preço.** Duas bibliotecas. O GSAP carrega só na página com banner.

## 12. Ingredientes são imagens soltas

- **Problema.** O efeito de referência usa um vídeo por transição.
- **Decisão.** Cada ingrediente é uma imagem recortada com posição, escala, rotação e profundidade guardadas no slide.
- **Descartado.** Vídeo: pesado no celular, preso a uma ordem fixa de slides, e cada produto novo exigiria produzir outro.
- **Preço.** Depende de recortes bem-feitos. A [especificação das fotos](identidade-visual.md#6-fotos) trata disso.

## 13. Limite de tentativas no próprio banco

- **Problema.** Pedido, login e consulta de região são públicos e podem ser abusados.
- **Decisão.** Uma tabela e uma função no Postgres contam tentativas por visitante e janela de tempo.
- **Descartado.** Contar na memória do servidor: na Vercel cada visita pode cair em outra máquina. Redis: mais uma conta e mais uma mensalidade.
- **Preço.** Uma escrita a mais por operação sensível. Não segura ataque de grande volume; esse é papel do firewall da Vercel.

## 14. Dependência entra na fase que a usa

- **Problema.** Instalar tudo no começo deixa bibliotecas envelhecendo sem uso.
- **Decisão.** Cada fase instala o que usa. A compatibilidade de todas com Next 16 e React 19 já foi verificada.
- **Descartado.** Instalar tudo na Fase 1.
- **Preço.** Nenhum relevante.

## 15. Página 404 por rota

- **Problema.** Com dois layouts raiz, o Next.js não sabe qual usar em um endereço que não existe.
- **Decisão.** Uma rota que captura o que sobrou, `app/(store)/[...rest]`, responde com a página 404 da loja.
- **Descartado.** `global-not-found`: ainda é experimental na versão 16.5.
- **Preço.** Um arquivo a mais. O código 404 sai certo, mas o conteúdo só aparece depois que o JavaScript carrega: é como o Next.js trata `notFound()`. Quando o recurso ficar estável, a rota sai.

## 16. Fonte dos títulos dentro do projeto

- **Problema.** A Dela Gothic One é japonesa. Pelo Google, ela vem em 123 recortes, e só a lista deles soma 33 KB de CSS antes da primeira pintura.
- **Decisão.** Guardar o recorte latino, de 14 KB, em `config/fonts`, junto com a licença. O CSS da abertura caiu de 41 para 7 KB.
- **Descartado.** Trocar de fonte; aceitar o peso.
- **Preço.** Uma versão nova da fonte precisa ser trazida à mão.
