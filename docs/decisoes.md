# Decisões de arquitetura

Cada registro diz o problema, a escolha, o que foi descartado e o preço que se paga. Quando uma decisão mudar, o registro antigo recebe "Substituída por" e o novo entra no fim.

Todas estão **aceitas**, em dezembro de 2026:

| Decisões | Fase | Dia |
| --- | --- | --- |
| 1 a 16 | 1 | 22 |
| 17 a 26 | 2 | 22 |
| 27 a 33 | 3 | 23 |
| 34 e 35 | 4 | 23 |
| 36 e 37 | 5 | 26 |
| 38 a 41 | 6 | 26 |
| 42 a 46 | 7 | 27 |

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
- **Decisão.** O administrador escuta um canal só dele, e o cliente, um com o código do pedido. Os dois só dizem "mudou"; os dados vêm do servidor. As duas telas também consultam a cada 30 s.
- **Mudou na Fase 4.** O plano era o administrador escutar a tabela, sob a RLS. Com o sinal vazio, a permissão fica em um lugar só ([escolhas da Fase 4](fase-4.md#5-escolhas)).
- **Descartado.** Abrir a tabela de pedidos para visitantes com filtro por código: um erro na política vazaria todos os pedidos.
- **Preço.** Uma consulta extra por mudança.

## 8. Páginas prontas, atualizadas por etiqueta

- **Problema.** A loja precisa abrir rápido sempre, e a mudança de preço precisa aparecer na hora.
- **Decisão.** `use cache` com `cacheTag` nas leituras públicas e `updateTag` ao salvar no painel.
- **Descartado.** Consultar o banco a cada visita: mais lento, mais caro e fora do ar junto com o banco. Atualizar a cada X minutos: preço velho na tela.
- **Preço.** Mudança feita direto no banco, fora do painel, não aparece sozinha. Substituída neste ponto pela decisão 27.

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

## 11. GSAP no banner, Motion nas listas

- **Problema.** A explosão precisa de dezenas de movimentos sincronizados; o resto da interface precisa de reações curtas.
- **Decisão.** GSAP só no palco do banner e nos pratos e ingredientes que viajam pela tela. Motion em listas cujos itens entram, saem e mudam de lugar. Gaveta, barras e botões ficam com CSS. Nunca dois no mesmo elemento.
- **Descartado.** Só Motion: coordenar a sequência inteira seria frágil. Só GSAP: entrada e saída de componentes React exigiriam código manual.
- **Preço.** Duas bibliotecas. Nenhuma entra na primeira carga da página inicial: o GSAP chega logo depois, e a Motion, com o carrinho.

## 12. Ingredientes são imagens soltas

- **Problema.** O efeito de referência usa um vídeo por transição.
- **Decisão.** Cada ingrediente é uma imagem recortada, movida por código. O lugar de cada um é assunto do [item 18](#18-o-banner-escolhe-o-lugar-dos-ingredientes).
- **Descartado.** Vídeo: pesado no celular, preso a uma ordem fixa de slides, e cada produto novo exigiria produzir outro.
- **Preço.** Depende de recortes bem-feitos. A [especificação das fotos](identidade-visual.md#6-fotos) trata disso.

## 13. Limite de tentativas no próprio banco

- **Problema.** O envio de pedido e a entrada do painel são públicos e podem ser abusados.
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
- **Preço.** Um arquivo a mais. O código 404 sai certo, mas o conteúdo só aparece depois que o JavaScript carrega: é como o Next.js trata `notFound()`. Quando o recurso ficar estável, a rota sai. Para os endereços do painel, substituída pela decisão 29.

## 16. Fonte dos títulos dentro do projeto

- **Problema.** A Dela Gothic One é japonesa. Pelo Google, ela vem em 123 recortes, e só a lista deles soma 33 KB de CSS antes da primeira pintura.
- **Decisão.** Guardar o recorte latino, de 14 KB, em `config/fonts`, junto com a licença. O CSS da abertura caiu de 41 para 7 KB.
- **Descartado.** Trocar de fonte; aceitar o peso.
- **Preço.** Uma versão nova da fonte precisa ser trazida à mão.

## 17. O CSS posiciona, a animação só viaja

- **Problema.** Se a biblioteca de animação decidisse onde cada peça fica, girar o celular, faltar JavaScript ou pedir menos movimento deixaria o palco desmontado.
- **Decisão.** O React põe o slide novo no estado final e o CSS o posiciona. O GSAP devolve cada peça ao ponto de partida, faz a viagem e, no fim, apaga os próprios estilos. A fila de cliques é uma regra pura, com testes, fora da animação.
- **Descartado.** Posições no GSAP: precisariam ser recalculadas a cada mudança de tela.
- **Preço.** Cada troca mede o palco antes de começar.

## 18. O banner escolhe o lugar dos ingredientes

- **Problema.** Guardar posição e profundidade em cada slide obrigaria o dono a compor a cena à mão, e duas vezes: computador e celular.
- **Decisão.** O banner tem vagas prontas para cada formato de tela e as preenche pela ordem, começando pelos quatro cantos. O slide guarda só a imagem de cada ingrediente e, se precisar, um ajuste de tamanho e de inclinação.
- **Descartado.** Um editor de posições no painel.
- **Preço.** Menos liberdade para compor um slide diferente dos outros.

## 19. O carrinho guarda a escolha, nunca o preço

- **Problema.** O carrinho fica dias no aparelho, e nesse tempo preço, nome e disponibilidade mudam.
- **Decisão.** São gravados produto, opções, quantidade e observação. Nome e preço vêm do cardápio a cada visita, e um item que acabou ou mudou pede atenção antes de finalizar.
- **Descartado.** Copiar nome e preço para o carrinho: mostraria valor velho e convidaria a adulterar.
- **Preço.** O carrinho espera o cardápio chegar. Enquanto isso, mostra o contorno da tela.

## 20. O endereço da página guarda o filtro

- **Problema.** Voltar de um produto não pode desfazer a busca, e o dono vai querer mandar um link só dos doces.
- **Decisão.** `?categoria=`, `?busca=` e `?promocoes=1` são a única fonte do que o cardápio mostra.
- **Descartado.** Guardar o filtro na memória da página.
- **Preço.** O filtro só se aplica depois que o JavaScript carrega. Sem ele, aparece o cardápio inteiro.

## 21. Checkout em uma página, regras por parâmetro

- **Problema.** Finalizar pede muitos campos, e as regras (região, mínimo, formas de pagamento) são do dono, não do código.
- **Decisão.** Quatro etapas na mesma página, com o total sempre à vista. Um esquema Zod recebe as regras do restaurante e confere tudo de uma vez; na Fase 4 o servidor usa o mesmo esquema.
- **Descartado.** Uma tela por etapa: esconde o que falta. Preencher a rua pelo CEP com um serviço de fora: mais um ponto de falha, e não foi pedido.
- **Preço.** O cliente digita o endereço inteiro.

## 22. Estado compartilhado sem provedor

- **Problema.** Carrinho, gaveta e cardápio são usados em pontos distantes de uma página feita quase toda no servidor.
- **Decisão.** Um armazenamento de poucas linhas, em `lib/utils/store.ts`, lido com `useSyncExternalStore`.
- **Descartado.** Um contexto do React em volta da loja: cada mudança redesenharia tudo o que o usa. Zustand ou Redux: mais uma biblioteca para o que cabe em um arquivo.
- **Preço.** Só serve ao navegador. No servidor, o carrinho é sempre vazio.

## 23. Páginas visitadas continuam guardadas

- **Problema.** O Next.js mantém as páginas visitadas escondidas, com tudo o que a pessoa fez nelas. Isso é bom no cardápio, mas reabriria a pizza com os sabores do pedido anterior.
- **Decisão.** Cardápio e checkout lembram. O produto lembra de quem saiu no meio e recomeça depois que o item vai para o carrinho.
- **Descartado.** Desligar o recurso: voltar ao cardápio perderia a posição da lista.
- **Preço.** Cada tela nova precisa decidir se lembra ou recomeça.

## 24. Imagens próprias em 3D até as fotos chegarem

- **Problema.** A loja depende de pratos recortados, e as fotos do restaurante ainda não existem.
- **Decisão.** Pratos e ingredientes modelados em 3D para este projeto, no ângulo e na luz da [especificação das fotos](identidade-visual.md#6-fotos).
- **Descartado.** Banco de imagens: comida de outro restaurante, com licença para administrar. Esperar as fotos: não haveria como testar o banner.
- **Preço.** São exemplos e não retratam a comida servida. Precisam sair antes de publicar.

## 25. Imagem de compartilhamento para cada prato

- **Problema.** O link de um prato no WhatsApp mostra a imagem que a página oferece, e o recorte sozinho ficaria sobre fundo preto.
- **Decisão.** No build, o `sharp` põe cada prato na cena dele, em um JPEG de 1200 × 630 com menos de 60 KB.
- **Descartado.** Pedir ao dono uma segunda imagem por produto.
- **Preço.** O build cria uma imagem por prato.

## 26. Marca provisória: os buscadores leem, mas não listam

- **Problema.** Uma loja com pratos de exemplo não pode aparecer no Google. Bloquear a leitura pelo `robots.txt` não resolve: sem ler a página, o buscador não vê o aviso e pode listar o endereço.
- **Decisão.** A leitura fica liberada, toda resposta pede para não ser listada e o mapa do site não é anunciado. Mudar `isProvisional` em `config/brand.ts` libera tudo de uma vez, só no site de verdade ([decisão 44](#44-o-endereço-de-teste-nunca-usa-o-banco-de-verdade)).
- **Descartado.** Bloquear só pelo `robots.txt`.
- **Preço.** Esquecer essa mudança deixaria a loja fora do Google. Ela está na [lista final da publicação](publicacao.md#13-lista-final-antes-de-abrir).

## 27. A cópia das páginas vence em até uma hora

- **Problema.** Até as telas do painel existirem, o cardápio é mudado direto no banco, e a etiqueta sozinha não percebe. Promoção também começa e termina sem ninguém salvar nada.
- **Decisão.** Cada leitura vale até a próxima virada de promoção, entre 1 minuto e 1 hora. As etiquetas continuam, para o painel atualizar na hora.
- **Descartado.** Só etiquetas, como na decisão 8: promoção vencida ficaria na tela.
- **Preço.** Até 1 hora de espera quando a mudança é feita fora do painel.

## 28. Com banco, nunca a demonstração

- **Problema.** Se a leitura do banco falhasse e a loja mostrasse o cardápio de exemplo, alguém poderia pedir um prato que não existe.
- **Decisão.** `services/source.ts` decide uma vez: sem nenhuma variável do Supabase, demonstração; com as duas, só o banco, e falha é erro; com uma só, erro. Quando a marca deixar de ser provisória, ficar sem banco para o build do site de verdade. Nos endereços de teste e na checagem do GitHub, sem banco continua a demonstração.
- **Descartado.** Demonstração como reserva.
- **Preço.** Uma publicação nova falha se o banco estiver fora do ar. A que está no ar continua.

## 29. O painel tem a própria página 404

- **Problema.** Endereço inexistente do painel caía na 404 da loja e contava a quem não entrou quais telas existem.
- **Decisão.** `app/admin/(painel)/[...rest]` confere o administrador antes de responder. Quem não entrou vai sempre para a entrada; quem entrou vê a 404 do painel.
- **Descartado.** Uma 404 só para as duas áreas.
- **Preço.** Mais dois arquivos.

## 30. O carrinho confere no banco antes de tirar um prato

- **Problema.** O cardápio do carrinho é uma cópia de até 1 hora. Um prato recém-criado pareceria ter saído do cardápio e seria apagado do carrinho.
- **Decisão.** Quando um prato falta, está esgotado ou mudou de opções, o carrinho pergunta a `/api/catalogo/agora`, que lê o banco na hora. Sem resposta, nada é tirado.
- **Descartado.** Ler sempre na hora: tornaria a loja lenta e dependente do banco a cada visita.
- **Preço.** Uma rota pública que consulta o banco. O limite de chamadas dela fica no firewall ([item 42](#42-as-rotas-que-só-leem-têm-o-limite-no-firewall)).

## 31. A entrada não diz por que recusou

- **Problema.** Mensagem ou demora diferente para "e-mail não existe" revela quem tem conta.
- **Decisão.** A mesma resposta para e-mail errado, senha errada e conta sem papel, com piso de 500 ms. O papel fica no banco, não no token, e é lido a cada página.
- **Descartado.** Papel dentro do token: quem perdesse o acesso continuaria entrando até ele vencer.
- **Preço.** Uma consulta a mais por página do painel. Quem erra o e-mail não é avisado de qual campo errou.

## 32. Provas que não gravam, para o banco de verdade

- **Problema.** Provar que ninguém muda um preço exige tentar mudar. Com uma tranca aberta, a tentativa estragaria o banco do restaurante.
- **Decisão.** As provas que tentam gravar rodam só no banco local. No de verdade rodam as que não alcançam nenhuma linha, e só com a chave publicável.
- **Descartado.** Rodar tudo no banco de verdade e desfazer depois: uma queda no meio deixaria a sujeira.
- **Preço.** Dois conjuntos de provas para manter.

## 33. O restaurante cadastra tudo sozinho

- **Problema.** O cardápio, as fotos e as configurações dependeriam de alguém técnico, na estreia e a cada mudança de preço.
- **Decisão.** Tudo o que é do restaurante fica no painel, inclusive nome, logotipo, entrega e chave Pix. O banco de verdade começa vazio, e o primeiro acesso mostra o que falta para abrir.
- **Descartado.** Carregar o cardápio por nós, em uma transação só, como a Fase 3 previa.
- **Preço.** A loja de verdade teve de esperar a Fase 5. Chaves do Supabase, domínio e conta de cada administrador continuam com quem cuida do sistema.

## 34. Horário marcado segue os turnos, e não o botão

- **Problema.** Em "sempre aberto", o banco aceitava um pedido marcado para as 4h da manhã. O botão manual fala de agora, não de amanhã.
- **Decisão.** O horário marcado precisa cair em um turno, qualquer que seja o modo. Com a loja fechada pelo botão, também não se agenda. A antecedência é só da tela: o banco não recusa quem demorou um pouco no checkout.
- **Descartado.** Exigir no banco a antecedência e a meia hora exata.
- **Preço.** Quem burlar a tela consegue marcar 19:07, ou para daqui a pouco. O restaurante vê o horário e decide. Restaurante sem turno cadastrado não tem horário para oferecer.

## 35. A chave do pedido vence em 4 horas

- **Problema.** A chave que impede pedido repetido ficava no aparelho para sempre. Quem perdesse a resposta e voltasse dias depois seria levado ao pedido antigo. E, se a loja fechasse logo após a queda, o botão bloqueado escondia que o pedido tinha entrado.
- **Decisão.** A chave vence 4 horas depois do último envio ou do horário marcado. Antes disso, abrir o checkout procura o pedido e leva a pessoa até ele.
- **Descartado.** Vencer em minutos, que abriria espaço para pedido duplicado.
- **Preço.** Quem só volta depois das 4 horas faz um pedido novo, sem aviso do antigo.

## 36. O Pix sem confirmação avisa, e não trava

- **Problema.** O painel deixava preparar e concluir um pedido com o Pix ainda não confirmado, sem dizer nada, e a página do cliente prometia o contrário.
- **Decisão.** Do preparo em diante, avançar um pedido assim mostra "O Pix deste pedido ainda não foi confirmado" e pergunta se continua. Continuar não marca o Pix como pago: só o administrador confirma. A página do cliente diz se o Pix foi confirmado, sem prometer que o preparo espera por ele.
- **Descartado.** Impedir o avanço: travaria a cozinha quando o dinheiro já caiu e ninguém marcou.
- **Preço.** A pergunta volta a cada etapa até alguém marcar como pago. O banco não confere: a regra é da tela.

## 37. A loja nova nasce fechada

- **Problema.** A loja nascia seguindo os horários. Bastava ter horário, produto e entrega ou retirada para abrir sozinha, mesmo sem nome ou telefone.
- **Decisão.** Ela nasce fechada e só abre quando alguém escolhe "Abrir agora" ou "Seguir os horários", o que o painel recusa com o cadastro incompleto. Com tudo pronto, o início diz que falta abrir e como. A migration muda só a loja ainda sem nome e sem telefone.
- **Descartado.** Abrir sozinha assim que o cadastro ficasse completo.
- **Preço.** Um toque a mais na estreia. O botão diz só "Fechado", sem contar se foi alguém que fechou.

## 38. A venda conta quando é concluída, paga ou não

- **Problema.** Contar só o que foi marcado como pago esconderia vendas entregues que ninguém lembrou de marcar. Contar pela data do pedido poria no dia errado o que foi agendado.
- **Decisão.** Entra o pedido concluído, pela data de conclusão, no fuso do restaurante, com o pagamento "a receber" ou não. É a mesma regra no início do painel, no financeiro e nos arquivos. O arquivo de vendas diz a situação do pagamento de cada pedido.
- **Descartado.** Uma segunda conta, do dinheiro recebido: pediria a data de cada pagamento e conferência com o banco.
- **Preço.** A receita não é o que há no caixa. Corrigir um pedido antigo e concluí-lo de novo o leva para o dia novo.

## 39. "Resultado operacional estimado", e não "lucro"

- **Problema.** O sistema só conhece as vendas e as despesas lançadas. Chamar a diferença de lucro induziria decisões erradas.
- **Decisão.** O nome é sempre "Resultado operacional estimado", com a conta à vista e a frase de que não inclui impostos nem custos não lançados. Resultado negativo é dito em palavras, e não só pela cor. Quando o período anterior foi zero ou negativo, a tela diz isso no lugar da porcentagem.
- **Descartado.** "Lucro" com um aviso no rodapé, e uma porcentagem qualquer para não deixar vazio.
- **Preço.** Um nome comprido, que ocupa mais espaço no celular.

## 40. O arquivo falha em vez de sair incompleto

- **Problema.** O banco devolve no máximo 1.000 linhas por vez, e a Vercel limita o tamanho da resposta. Um arquivo cortado parece certo e soma errado.
- **Decisão.** A rota lê em lotes, continuando da última linha recebida, e envia aos poucos. Se um lote falhar, o download é interrompido, e o navegador acusa.
- **Descartado.** Montar o arquivo inteiro na memória, e terminar com um aviso na última linha: ele passaria despercebido e entraria na planilha.
- **Preço.** Uma falha no fim obriga a baixar tudo de novo.

## 41. Texto de fórmula ganha um apóstrofo no arquivo

- **Problema.** Uma despesa chamada `=1+1` viraria conta no Excel. Um texto malicioso poderia fazer mais do que isso.
- **Decisão.** Texto que o Excel leria como fórmula sai com `'` na frente. Quem monta a linha diz o que é texto e o que é número, então `-12,50` continua somando.
- **Descartado.** Recusar esses nomes na tela, ou gerar `.xlsx`, que pediria mais uma dependência.
- **Preço.** O `'` aparece na célula.

## 42. As rotas que só leem têm o limite no firewall

- **Problema.** O cardápio em JSON, o cardápio de agora e o acompanhamento do pedido são públicos. Um programa em repetição ocuparia o servidor e o banco.
- **Decisão.** Uma regra só no firewall da Vercel: 600 chamadas por minuto, por IP, somando `/api/catalogo`, `/api/catalogo/agora`, `/pedido/[id]/agora` e `/checkout/enviado`. Quem passa disso recebe 429, antes de chegar ao servidor. Um celular acompanhando um pedido chama 2 vezes por minuto, e mais uma a cada mudança de status: mais de 200 celulares na mesma rede cabem com folga. A tela que receber 429 guarda o que já mostrava e tenta de novo. A regra está em [arquitetura.md](arquitetura.md#8-segurança).
- **Descartado.** Contar no banco, como na entrada e no envio do pedido ([item 13](#13-limite-de-tentativas-no-próprio-banco)). Contar é uma gravação, e ler um pedido é uma consulta por índice: o limite custaria mais do que protege. `/api/catalogo` é página pronta, que hoje sai sem servidor nem banco, e contar obrigaria a montá-la a cada visita.
- **Preço.** Em São Paulo, US$ 0,80 por milhão de chamadas permitidas no plano Pro; as barradas não são cobradas ([tabela da Vercel](https://vercel.com/docs/pricing/regional-pricing/gru1), vista em 26/12/2026). A regra é criada no painel da Vercel, fora do código: não existe no computador de quem desenvolve, nenhum teste daqui a confere, e ela precisa ser feita na publicação. Um ataque vindo de muitos IPs passa pela regra; dele cuida a proteção contra ataques em massa, que a Vercel já liga em todo projeto.

## 43. A política de conteúdo aceita os scripts da própria página

- **Problema.** A CSP mais estrita dá a cada visita um código sorteado, e só roda o script que o traz. O Next.js só consegue fazer isso montando toda página na hora, e a loja é feita de páginas prontas ([item 8](#8-páginas-prontas-atualizadas-por-etiqueta)).
- **Decisão.** A CSP sai do `next.config.ts`, igual para todos, com `'unsafe-inline'` em script e estilo. Script, foto, conexão, formulário e moldura só valem da própria loja e do banco dela. Nenhum outro site abre a loja ou o painel dentro dele.
- **Descartado.** O código sorteado só no painel: seriam duas políticas, e a entrada do painel também é página pronta. O resumo de cada script (SRI): é experimental no Next.js e não cobre os scripts escritos dentro da página.
- **Preço.** Se um dia um texto malicioso virar HTML, a CSP não impede o script dele de rodar. Impede que ele carregue código de outro site ou mande dados por conexão, foto ou formulário, mas não que leve a pessoa a outro endereço. A primeira defesa continua sendo o React, que escreve todo texto como texto; o código não usa `dangerouslySetInnerHTML`. Serviço novo no navegador, como medição de visitas ou mapa, só funciona depois de entrar em `config/security-headers.ts`.

## 44. O endereço de teste nunca usa o banco de verdade

- **Problema.** A Vercel monta um endereço para cada ramo. Com as chaves do banco, um teste gravaria pedido na cozinha. E a proteção da Vercel contra buscadores não cobre um domínio próprio ligado a um ramo.
- **Decisão.** As variáveis do Supabase ficam só em *Production*, e o build para com uma explicação se o endereço ou a chave publicável chegar a um endereço de teste. `isListed`, em `config/site.ts`, é a única regra dos buscadores: marca definitiva e site de verdade, pelo `VERCEL_ENV`.
- **Descartado.** Um segundo banco para testes: mais uma conta para pagar e manter em dia, para uma loja só.
- **Preço.** Mudança que depende do banco é testada no computador, com o banco local. Se as variáveis de sistema da Vercel forem desligadas, a loja some dos buscadores e a trava do banco não age; o [guia](publicacao.md#5-ajustar-o-projeto) manda conferir.

## 45. Apagar os dados de um cliente não apaga os pedidos

- **Problema.** Quem compra pode pedir para apagar os próprios dados. Apagar os pedidos junto mudaria as vendas de meses já fechados.
- **Decisão.** Uma função do banco, `erase_customer`, só para o administrador, apaga o cadastro e os endereços e tira dos pedidos nome, telefone, endereço, referência e observações. Ficam número, itens, valores, datas, região e forma de pagamento. Pedido em andamento impede, e a trava é a mesma que `create_order` usa: um pedido que entra no mesmo instante ou impede a exclusão, ou nasce em um cadastro novo. O link do pedido continua abrindo para quem o tem, porque já não mostrava nome, telefone nem rua, e agora perde também o bairro e as observações.
- **Descartado.** Apagar os pedidos; trocar o nome por um texto como "Cliente apagado" no banco, que se confundiria com um nome de verdade; e apagar sozinho depois de um prazo, que é escolha do restaurante e pode ser somado depois.
- **Preço.** Não dá para desfazer. O pedido apagado não volta de etapa: não há mais para quem ligar nem aonde entregar. As cópias de segurança do banco guardam o dado até vencerem, e o que está no WhatsApp ou no papel é apagado à mão.

## 46. O toque dado antes da hora vale

- **Problema.** A página do produto e a do cardápio aparecem prontas antes de o JavaScript chegar. No celular com internet lenta, dava para tocar em "Adicionar" e ver a página recarregar sem o item, ou marcar um tamanho que não entrava no preço.
- **Decisão.** "Adicionar" e a busca são formulários com uma função em `action`: o React guarda o envio feito cedo e o entrega quando a página fica pronta. O que já estava marcado ou digitado é lido da própria tela nesse momento. `tests/e2e/toque-cedo.spec.ts` prova isso segurando o JavaScript.
- **Descartado.** Deixar os botões desligados até a página ficar pronta: em internet lenta, a loja pareceria quebrada.
- **Preço.** O campo e a tela precisam se acertar uma vez ao abrir, e quem mexer neles tem de manter isso. O botão "+" dos cards ficou de fora: tocado cedo, não faz nada, e a pessoa toca de novo.

## 47. Reembolso é cancelar o pedido concluído

- **Problema.** O concluído não podia ser cancelado. Para tirar das vendas um pedido reembolsado, era preciso voltar uma etapa e só então cancelar, e isso não estava claro.
- **Decisão.** O concluído se cancela em um passo. A venda sai do dia da conclusão, e o cancelamento conta no dia em que foi feito. A data da conclusão fica guardada: reabrir devolve a venda ao mesmo dia. O pagamento continua marcado como estava.
- **Descartado.** Um valor negativo no dia do reembolso, que pediria reembolso parcial e outra conta no financeiro; e devolver o Pix pelo sistema, que não fala com o banco.
- **Preço.** Reembolsar uma venda antiga muda o total de um mês que já passou. Não há reembolso de parte do pedido.

## 48. Sem banner, a página inicial abre no fogo

- **Problema.** Sem banner, a página inicial mostrava um tacho vazio, que o restaurante não quis. O pedido foi um carrossel de tela cheia, que troca de produto com uma cortina, com hambúrgueres, luz de cinema e fogo.
- **Decisão.** Uma abertura própria, só para quando não há banner. A cortina é um recorte que anda e um conteúdo que anda o mesmo tanto ao contrário: só `transform`, sem redesenhar a página. O fogo é código nosso, em WebGL, sem biblioteca. Ele chega depois da primeira pintura e, se não puder rodar, a abertura funciona sem ele.
- **Descartado.** Vídeo de fogo, que pesa megabytes no celular e não acompanha a troca; biblioteca 3D, que sozinha pesaria mais do que a página; e gravar os hambúrgueres como slides do banner, porque pareceriam cadastrados pelo restaurante.
- **Imagens.** A primeira versão usava hambúrgueres em 3D, como os da [decisão 24](#24-imagens-próprias-em-3d-até-as-fotos-chegarem). O restaurante pediu realismo de cinema, e só aqui eles deram lugar a cinco fotos de banco de imagens. Autores e licença estão na [identidade visual](identidade-visual.md#6-fotos).
- **Preço.** Imagens e nomes são exemplos e não mudam pelo painel. A página avisa "Imagens ilustrativas", e eles precisam virar os do restaurante, ou dar lugar a um banner, antes de a loja abrir.
