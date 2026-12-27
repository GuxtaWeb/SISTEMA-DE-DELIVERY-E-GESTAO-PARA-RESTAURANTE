# Fase 7: testes e publicação

A loja sai do computador e vai para a internet, provada em celular de verdade. São sete cards. Os cinco primeiros não dependem do restaurante; o sexto é feito com ele.

**Situação:** cards 1 a 5 e 7 prontos em 27 de dezembro de 2026. O card 6, a publicação, está em andamento: a loja está no ar no endereço da Vercel, fechada, sem domínio.

**Pronto quando:** o fluxo inteiro passa em Android e iPhone, e o site está no domínio do restaurante.

## 1. Como trabalhar

- Cada card é de um Líder Técnico, com pasta e ramo próprios: `feat/fase-7-01-seguranca`. No máximo dois ao mesmo tempo, nos pares da tabela.
- O banco local é um só. Só o card 3 tem migration e usa `db:reset`. Quem divide o banco avisa antes do `db:test`, que roda sozinho.
- Migration nova vai ao Supabase de verdade só com autorização nova do dono. Publicar também.
- Nenhum teste grava no Supabase de verdade. A exceção é o pedido de prova do card 6, feito com o dono.
- Vale para toda tela e toda ação o que está na [seção 1 da Fase 5](fase-5.md#1-como-trabalhar).
- Defeito achado em um card é consertado nele quando é pequeno. Se muda regra de negócio ou contrato, volta para o GP.

## 2. Cards

| Ordem | Card | Perfil | Depois de | Banco local |
| --- | --- | --- | --- | --- |
| A | **1. Segurança** | Backend | | Divide com o 2 |
| A | **2. Acertos de tela** | Frontend | | Divide com o 1 |
| B | **3. Privacidade** | Backend | 1 | **Só ele** |
| B | **4. Preparo da publicação** | DevOps | 1 | Não usa |
| C | **5. Teste de ponta a ponta** | QA | 2 e 3 | **Só ele** |
| D | **6. Publicação, com o dono** | GP e dono | 4 e 5 | Não usa |
| E | **7. Documentos** | GP | 6 | Não usa |

### 1. Segurança (pronto)

- **Aceite:**
  - as rotas públicas que só leem têm limite de chamadas: `/api/catalogo`, `/api/catalogo/agora` e `/pedido/[id]/agora`. O card escolhe entre o banco e o firewall da Vercel, com o custo de cada um, e registra a decisão. O acompanhamento normal de um pedido, com várias pessoas na mesma rede, nunca é barrado;
  - cabeçalhos de segurança em todas as respostas: a página não abre dentro de outro site, o tipo do arquivo não é adivinhado, e o endereço secreto do pedido não vai no `Referer`;
  - política de conteúdo (CSP) sem quebrar o que já existe: páginas prontas, cenas em 3D, fotos do Storage e tempo real. Se a versão estrita obrigar a montar toda página na hora, vale a mais simples, com o motivo escrito;
  - revisão das três travas (validação, permissão, RLS) em toda ação e rota, com a lista do que foi olhado. Cada furo ganha um teste;
  - `npm audit` sem falha alta ou crítica que alcance quem usa a loja.

### 2. Acertos de tela (pronto)

Os limites conhecidos das fases 5 e 6, e a revisão de acessibilidade e desempenho.

- **Aceite:**
  - ponto de milhar também nas contagens de clientes;
  - com o contraste forçado do sistema, o item atual do menu do painel e a opção escolhida na lista de pedidos se distinguem;
  - "Promoções" e "Combos" saem do menu da loja quando não há nenhum, e o carrinho vazio não convida a um cardápio vazio;
  - com a letra em 200%, no celular, nada encosta no ícone do campo "Dia" nem na foto do cardápio;
  - toda tela passa em uma verificação automática de acessibilidade, na loja e no painel, com teclado e pedido de menos movimento;
  - medição da página inicial, do cardápio e do produto em celular simples simulado, com o antes e o depois. Nenhuma cena perde qualidade visual sem o dono ver.

### 3. Privacidade (pronto)

Migration `privacidade` e a página da política.

- **Aceite:**
  - o painel apaga os dados pessoais de um cliente que pedir: nome, telefone, endereços e observações. Os pedidos ficam, sem dizer de quem eram, e as somas do financeiro não mudam;
  - apagar pede confirmação, diz o que some e o que fica, e é recusado enquanto houver pedido em andamento;
  - só o administrador consegue, e só por função do banco;
  - a página da política diz o que é coletado, para quê, quem vê, por quanto tempo e como pedir para apagar. Tudo sai do que o sistema faz de fato, e o texto fica marcado como rascunho até o restaurante aprovar;
  - o checkout e o rodapé levam à política.

### 4. Preparo da publicação (pronto)

`docs/publicacao.md` e o que a Vercel precisa encontrar no projeto.

- **Aceite:**
  - guia para quem nunca publicou: ligar o GitHub à Vercel, escolher a região do servidor perto do banco, preencher as quatro variáveis, criar a regra de limite no firewall ([arquitetura, seção 8](arquitetura.md#8-segurança)), publicar, conferir, ligar o domínio e voltar à versão anterior;
  - o endereço de teste que a Vercel cria a cada ramo não mexe no banco de verdade nem aparece nos buscadores;
  - uma lista do que ainda mostra a marca provisória ou conteúdo de exemplo com o banco de verdade ligado. O que o painel já resolve fica de fora;
  - deixar de ser provisório e aparecer nos buscadores é um passo só, escrito no guia;
  - a cada envio ao GitHub, testes, tipos, lint e build rodam sozinhos, sem nenhuma chave real;
  - o guia diz como guardar cópia do banco e o que fazer se a loja ou o banco sair do ar.

### 5. Teste de ponta a ponta (pronto)

Playwright, com o banco local. É a única dependência nova da fase, só de desenvolvimento, e baixar os navegadores dela pede autorização.

- **Aceite:**
  - o fluxo inteiro em um comando: cadastrar produto, comprar com entrega e com retirada, Pix e dinheiro, confirmar, acompanhar, concluir e ver no financeiro;
  - as recusas: loja fechada, fora da região, preço mudado no meio, produto esgotado, internet que cai ao enviar, visitante no painel e pedido de outra pessoa;
  - passa nos motores do Chrome, do Firefox e do Safari, em 360 px e em computador;
  - o painel aberto na virada da meia-noite e depois de 1 hora, quando o acesso se renova, continua certo;
  - cinco detalhes que os cards 2 e 3 deixaram são acertados aqui:
    - na edição de categoria, a barra de salvar não cobre o cartão de cena que está com o foco do teclado;
    - com a letra em 200%, o número de pedidos não cobre o ícone do menu do painel;
    - também em 200%, o link de voltar do produto não fica por cima da foto;
    - no checkout em 360 px, com itens e a letra em 200%, o bloco "Confira o pedido" não passa da largura da tela;
    - a loja que só tem retirada não anuncia "Entrega e horários" no menu;
  - cada teste cria e apaga o que usa. Os passos que hoje são roteiros soltos viram testes do projeto.
- **Depois do card:** na página do produto, o que se toca ou escolhe antes de ela ficar pronta passou a valer. "Adicionar" recarregava a página sem pôr o item, e o tamanho marcado cedo aparecia na tela sem entrar no preço nem no pedido. Na busca do cardápio, o que se digita cedo também passou a valer: enviar recarregava a página e perdia o texto, e só digitar não mudava a lista (`tests/e2e/toque-cedo.spec.ts`).

### 6. Publicação, com o dono

Ordem: cadastrar, publicar no endereço da Vercel, provar, ligar o domínio e só então abrir a loja.

- **Aceite:**
  - o restaurante está cadastrado no painel, e a política, aprovada;
  - um pedido de verdade, do celular ao painel, com o aviso chegando sozinho pela internet;
  - um Pix de valor baixo pago com um aplicativo de banco;
  - Android, iPhone e o aparelho da cozinha, com o som do pedido novo; leitor de tela nas telas de comprar;
  - a imagem de compartilhamento aparece no WhatsApp;
  - um arquivo grande do financeiro baixa inteiro;
  - o limite de chamadas do firewall responde 429 a quem passa dele, sem barrar um pedido sendo acompanhado, e toda resposta sai com os cabeçalhos de segurança;
  - o domínio funciona com cadeado, e a versão anterior foi trazida de volta uma vez, para provar que dá.

**Provado em 27 de dezembro de 2026, no endereço da Vercel:**

- as páginas abrem com cadeado, com o cardápio e as fotos do banco, e saem com os cabeçalhos de segurança;
- o servidor responde de São Paulo, a região do banco;
- a entrada no painel funciona, e a mudança de um produto aparece na loja;
- um pedido em dinheiro, com entrega, chegou ao painel com som, passou pelas etapas e foi cancelado;
- dois Pix de valor baixo, com o código da loja, caíram na conta de quem recebe, e o pagamento foi confirmado no painel;
- o endereço de teste mostra a loja de demonstração, pede a conta da Vercel e fica fora dos buscadores;
- a volta à versão anterior funcionou, e a versão mais nova foi posta no ar de novo;
- o firewall deixou passar 600 chamadas e barrou as seguintes com 429, nas três rotas. Falta provar que não barra um pedido sendo acompanhado.

O resto do aceite ainda não foi provado.

### 7. Documentos (pronto)

README, arquitetura, decisões e guia do painel como o sistema ficou, com o que ainda é limite.

Foi feito antes do card 6. O que só a publicação prova está na [lista de limites](arquitetura.md#13-limites-conhecidos): cada item sai dela quando for provado.

## 3. O que só o dono pode fazer

Nada disto é preciso para os cards 1 a 5, fora a autorização das migrations.

| O quê | Para qual card |
| --- | --- |
| Autorizar a migration `privacidade` no Supabase de verdade | 3 |
| Cadastrar o restaurante, seguindo o [guia](guia-do-painel.md) | 6 |
| Ler e aprovar a política de privacidade, de preferência com quem entende de lei | 6 |
| Criar a conta na Vercel, preencher as chaves nela e escolher os [planos](planejamento.md#7-contas-e-custos) | 6 |
| Registrar o domínio | 6 |
| Emprestar um Android, um iPhone e o aparelho da cozinha | 6 |

## 4. Escolhas

- **Senha esquecida** continua com `npm run criar-admin`, feito por quem cuida do sistema. Recuperar por e-mail pede um serviço de envio, com conta e custo, para uma ou duas pessoas que entram no painel. Se o restaurante quiser, vira um card.
- **Dados apagados, pedidos mantidos.** Sumir com o pedido mudaria o financeiro de meses já fechados.
- **O preparo vem antes da conta.** O guia é escrito e o projeto fica pronto sem esperar a conta na Vercel; o que só dá para ver nela é conferido no card 6.
