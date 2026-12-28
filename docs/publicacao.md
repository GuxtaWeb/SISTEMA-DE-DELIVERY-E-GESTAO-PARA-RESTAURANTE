# Guia da publicação

Como pôr a loja na internet, conferir, desfazer e se recuperar de um problema. Foi escrito para quem nunca publicou um site. Siga a ordem: cada parte conta com a anterior.

O que está em **negrito** com nome em inglês é o texto da tela da Vercel ou do Supabase. As telas foram conferidas na documentação oficial em dezembro de 2026, não numa conta aberta. Se um botão mudou de lugar, abra o link da parte.

**Palavras usadas aqui**

| Palavra | O que é |
| --- | --- |
| GitHub | Onde o código está guardado |
| Vercel | Quem põe o site no ar |
| Supabase | Onde fica o banco: cardápio, pedidos e fotos |
| Projeto | A loja dentro da Vercel. No Supabase também há um projeto: o banco |
| `master` | A versão principal do código. O que entra nela vai para o site |
| Ramo | Uma cópia do código para trabalhar sem mexer na principal |
| Publicação (*deployment*) | Uma versão do site montada pela Vercel |
| Repositório | A pasta do projeto no GitHub |
| Montagem (*build*) | A Vercel transformando o código em site. Leva alguns minutos |
| **Production** e **Preview** | O site de verdade e os endereços de teste |
| Variável | Um valor que fica na Vercel, fora do código: um endereço ou uma chave |
| Registro A, CNAME, MX, TXT | Linhas da lista de endereços do domínio (o DNS). A e CNAME levam ao site; MX e TXT cuidam do e-mail |
| IP | O número que identifica uma conexão de internet |

## 1. Antes de começar

Tenha em mãos:

- a entrada no GitHub da conta dona do repositório;
- a entrada no Supabase, no projeto do restaurante;
- um cartão para o plano pago da Vercel;
- a entrada no lugar onde o domínio foi comprado, como o Registro.br. Só para a [parte 9](#9-ligar-o-domínio).

**Pergunte a quem cuida do código**, e só siga com três respostas "sim":

1. O banco de verdade tem todas as tabelas e funções da versão que vai ao ar? Publicar o site **não** atualiza o banco.
2. A minha conta de administrador do painel existe? Com qual e-mail?
3. As checagens do último envio passaram? No GitHub, a aba **Actions** mostra um sinal verde.

**Custos**, em dólar, sem impostos nem a variação do cartão:

| Serviço | Plano | Preço |
| --- | --- | --- |
| Vercel | **Pro**, com uma pessoa | [US$ 20 por mês](https://vercel.com/pricing), com US$ 20 de uso incluídos. O que passar disso é cobrado |
| Supabase | **Pro** | [US$ 25 por mês](https://supabase.com/pricing) |
| GitHub | Gratuito | Zero |
| Domínio | | Uma cobrança por ano, de quem vende o domínio |

- **O plano gratuito da Vercel não serve para vender.** Os [termos](https://vercel.com/legal/terms) só o permitem para uso pessoal ou não comercial. Dá para conhecer a ferramenta com ele, mas passe ao **Pro** antes de aceitar pedidos.
- **O gratuito do Supabase não serve para a loja aberta**: [pausa o banco](https://supabase.com/kb/faqs/platform/free-project-pausing) depois de uma semana com pouco movimento e não faz cópia sozinho ([parte 11](#11-cópia-do-banco)).
- **Evite susto na fatura da Vercel:** cada pessoa a mais que publica custa US$ 20 por mês. Confira quem está na equipe, e veja os avisos de gasto em **Spend Management**, na cobrança da conta ([como funciona](https://vercel.com/docs/spend-management)).

**Quando assinar:** antes da [parte 9](#9-ligar-o-domínio), no máximo.

- Vercel: **Settings** da conta > **Billing** ([documentação](https://vercel.com/docs/plans/hobby)).
- Supabase: na página de cobrança (**Billing**) da organização ([documentação](https://supabase.com/docs/guides/platform/billing-faq)). A primeira cópia automática pode levar até um dia.

**A loja não abre sozinha.** Com o banco novo, o site publicado mostra a loja fechada e não aceita pedido até alguém abrir no painel. Publicar cedo, para testar, não vende nada.

## 2. Descobrir a região do banco

O servidor do site precisa ficar na mesma região do banco. Longe dele, cada tela demora mais.

1. Entre no [Supabase](https://supabase.com/dashboard) e abra o projeto do restaurante.
2. Procure a região na página inicial do projeto ou em **Project Settings**. Ela aparece com um nome e um código, como `sa-east-1`.
3. Ache o código na tabela e anote a região da Vercel:

| Supabase | Código | Região na Vercel |
| --- | --- | --- |
| **South America (São Paulo)** | `sa-east-1` | **São Paulo, Brazil**, `gru1` |
| **East US (North Virginia)** | `us-east-1` | **Washington, D.C., USA**, `iad1` |

O plano do projeto pedia São Paulo. Se for outro código, procure na [lista de regiões da Vercel](https://vercel.com/docs/regions#region-list).

A região do banco não muda depois de criada. A da Vercel muda quando quiser.

## 3. Separar as variáveis

São quatro, e **todas ficam marcadas só em Production**, que é o site de verdade:

| Nome, exatamente assim | O que pôr | Tipo |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | O endereço do projeto no Supabase: `https://` + código + `.supabase.co` | **Config** |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | A chave que começa com `sb_publishable_` | **Config** |
| `SUPABASE_SECRET_KEY` | A chave que começa com `sb_secret_` | **Secret** |
| `NEXT_PUBLIC_SITE_URL` | O endereço da loja, com `https://` e sem barra no fim | **Config** |

- As duas chaves ficam no Supabase, em **Project Settings** > **API Keys**. O endereço aparece no botão **Connect**, no alto do projeto.
- **A chave `sb_secret_` abre o banco inteiro.** Copie direto do Supabase para a Vercel, com o **botão de copiar** ao lado de cada chave: a tela mostra a chave cortada, e selecionar com o mouse copia só um pedaço. Nunca por mensagem, e-mail, foto ou arquivo do projeto: o repositório é público.
- **`NEXT_PUBLIC_SITE_URL` fica para a [parte 9](#9-ligar-o-domínio).** Sem ela, a loja usa sozinha o endereço que a Vercel der.

**Por que só em Production?** A Vercel monta um endereço de teste para cada ramo. Ele nunca pode usar o banco de verdade: um pedido de teste cairia na cozinha. Sem as variáveis, ele mostra a loja de demonstração. Se alguém marcar o endereço e a chave publicável em **Preview** por engano, a publicação de teste falha de propósito e diz o motivo.

## 4. Criar o projeto na Vercel

> **A primeira publicação já é a do site de verdade**, mesmo que falhe. Por isso as variáveis entram antes de apertar **Deploy** (ou **Create Project**). ([documentação](https://vercel.com/docs/deployments/environments))

1. Crie a conta em [vercel.com/signup](https://vercel.com/signup), entrando com o GitHub.
2. Abra [vercel.com/new](https://vercel.com/new). Na lista, ache o repositório e toque em **Import**.
   - Não apareceu? Toque em **Adjust GitHub App Permissions** ou **Configure GitHub App**, libere **só** este repositório e salve. ([documentação](https://vercel.com/docs/git/vercel-for-github#missing-git-repository))
3. Confira que o tipo do projeto é **Next.js**. Não mude os comandos de montagem.
4. Abra **Environment Variables** e preencha as três variáveis do Supabase, **só em Production**. Se a tela não deixar escolher o ambiente ou o tipo, preencha assim mesmo e acerte no passo 2 da parte 5.
5. Toque em **Deploy** ou **Create Project**, o que aparecer, e espere alguns minutos. A Vercel pode pedir um código, que chega por e-mail.

**Deu erro?** Abra a publicação e leia o fim do registro (**Build Logs**):

| O registro diz | O que fazer |
| --- | --- |
| Falta uma variável, ou só uma das duas foi preenchida | Confira os nomes da [parte 3](#3-separar-as-variáveis), letra por letra |
| "Falta o banco…" | As variáveis do Supabase não estão em **Production** |
| "O endereço de teste não usa o banco de verdade…" | Elas estão marcadas em **Preview**: desmarque |
| Falha ao ler o banco | Veja se o projeto do Supabase está pausado ou fora do ar |

Depois de corrigir, publique de novo (passo 5 da parte 5).

## 5. Ajustar o projeto

Tudo fica em **Settings**, no menu do projeto.

1. **Ramo do site.** Em **Environments** > **Production**, o ramo tem de ser `master`. ([documentação](https://vercel.com/docs/deployments/environments))
2. **Variáveis.** Em **Environment Variables**, confira que as três estão só em **Production** e que `SUPABASE_SECRET_KEY` é **Secret**. Para corrigir uma, abra o menu dela, edite e deixe só **Production**. Se o tipo não puder mudar, apague a variável e crie de novo. Na mesma tela, marque **Enable access to System Environment Variables**: é assim que a loja sabe se está no site de verdade ou num endereço de teste. ([documentação](https://vercel.com/docs/environment-variables/system-environment-variables))
3. **Região.** Em **Functions** > **Function Regions**, escolha a região anotada na parte 2 e desmarque Washington, se não for ela. ([documentação](https://vercel.com/docs/functions/configuring-functions/region))
4. **Endereços de teste.** Em **Deployment Protection**, confira **Vercel Authentication** ligada, com **Standard Protection**. Assim só quem entra na sua conta da Vercel abre os endereços de teste. ([documentação](https://vercel.com/docs/deployment-protection))
5. **Publique de novo.** Nenhuma mudança de variável ou região vale para o que já está no ar. Em **Deployments**, abra o menu **⋯** da publicação mais nova **marcada Production**, toque em **Redeploy** e confirme.
6. Espere aparecer **Ready**, que quer dizer pronta. Toque nela e confira a região no resumo.

## 6. Criar o limite de chamadas

Sem ele, um programa pode chamar a loja sem parar e gastar o seu plano. A regra barra por um tempo quem passa de 600 chamadas por minuto. Um cliente comum não chega perto.

1. No menu do projeto, abra **Firewall** > **Configure** > **+ New Rule**.
2. Nome: `Limite das rotas que só leem`.
3. Em **If**, crie três condições. Ligue uma à outra com **OR** (qualquer uma basta), nunca com **AND**:

| Campo | Comparação | Valor |
| --- | --- | --- |
| **Request Path** | começa com (**Starts with**) | `/api/catalogo` |
| **Request Path** | combina com a expressão (**Matches expression**) | `^/pedido/[^/]+/agora$` |
| **Request Path** | igual a (**Equals**) | `/checkout/enviado` |

4. Em **Then**, escolha **Rate Limit**. Na primeira vez, a tela mostra o preço: leia e toque em **Continue**.
5. Preencha:
   - tipo **Fixed Window**;
   - **Time Window**: `60` segundos;
   - **Request Limit**: `600`;
   - chave de contagem: **IP**;
   - resposta: **Too Many Requests (429)**.
6. Toque em **Save Rule**, depois em **Review Changes** e **Publish**. Sem o **Publish**, a regra não vale.

O [passo a passo](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) e o [preço](https://vercel.com/docs/vercel-firewall/vercel-waf/usage-and-pricing) estão na documentação. O plano gratuito aceita uma regra dessas por projeto, com 1 milhão de chamadas incluídas. No **Pro**, São Paulo custa cerca de US$ 0,80 por milhão de chamadas que passam pela regra. As barradas não são cobradas.

## 7. Conferir

**Antes, preencha o painel.** Entre em `/admin` no endereço novo e cadastre os dados do restaurante e o cardápio, seguindo o [guia do painel](guia-do-painel.md). Com o banco vazio, a loja aparece com o nome provisório e sem pratos.

Use o endereço que a Vercel deu, terminado em `.vercel.app`: ele aparece em **Domains**, na página do projeto. Troque `loja.vercel.app` pelo seu.

**Como rodar os comandos:** no menu Iniciar do Windows, escreva `PowerShell` e abra. Copie o comando, troque o endereço, cole com Ctrl+V e aperte Enter. Nas respostas, `200` quer dizer que abriu, e `429`, que o limite barrou.

**No navegador**

- [ ] A página inicial abre com cadeado, com o nome do restaurante e **sem** a faixa de loja de demonstração.
- [ ] A loja aparece fechada.
- [ ] `/admin` pede e-mail e senha, e a entrada funciona.
- [ ] No painel, mude o texto de um produto e salve. A loja mostra a mudança.
- [ ] Uma foto enviada no painel aparece na loja.

**Os cabeçalhos de segurança**, instruções que a loja manda ao navegador para se proteger. Se faltar algum, mande o resultado a quem cuida do código.

```powershell
curl.exe -sI https://loja.vercel.app/
```

- [ ] A primeira linha traz `200`.
- [ ] Aparecem, em qualquer ordem: `content-security-policy`, `x-frame-options: DENY`, `x-content-type-options: nosniff`, `referrer-policy`, `permissions-policy` e `strict-transport-security`.
- [ ] Aparece `x-robots-tag: noindex`. É o certo por enquanto: ele some na [parte 10](#10-aparecer-nos-buscadores).

**O limite de chamadas.** O comando faz 700 chamadas e conta as respostas:

```powershell
curl.exe -s --parallel --parallel-max 20 -o NUL -w "%{http_code}\n" "https://loja.vercel.app/api/catalogo?teste=[1-700]" | Group-Object -NoElement
```

- [ ] Aparecem respostas `429`. A contagem recomeça a cada minuto: se só vier `200`, rode de novo. Se continuar, a regra não foi publicada.
- [ ] Depois de um minuto, a loja responde normalmente.

**O endereço de teste**, com quem cuida do código. Peça que envie um ramo qualquer e abra a publicação marcada como **Preview**, em **Deployments**:

- [ ] Numa janela anônima, ela pede para entrar na Vercel.
- [ ] Entrando, ela mostra a faixa de demonstração e `/admin` não deixa entrar.
- [ ] `curl.exe -sI` nesse endereço mostra `x-robots-tag: noindex`.

A barra de comentários da Vercel pode não aparecer nos endereços de teste: a política de segurança da loja a bloqueia. Não é defeito.

## 8. Publicar uma versão nova e voltar à anterior

**Publicar.** Tudo o que entra no `master` vai ao ar sozinho em alguns minutos. Antes, espere o sinal verde na aba **Actions** do GitHub: a Vercel **não** espera por ele. Quem cuida do código confere isso no ramo e só então o junta ao `master`. Se a montagem falhar, o site atual continua no ar.

**Voltar.** Se a versão nova quebrou algo, desfaça primeiro e investigue depois. ([documentação](https://vercel.com/docs/instant-rollback))

1. Na página do projeto, ache o quadro **Production Deployment** e toque em **Instant Rollback**.
2. Escolha a versão, toque em **Continue** e em **Confirm Rollback**. No plano gratuito, só dá para voltar à imediatamente anterior.
3. Abra a loja e confira.

**Depois de voltar, os envios novos deixam de ir ao ar sozinhos.** Com o conserto pronto, no mesmo quadro toque em **Manage**, escolha a versão nova e **Confirm**. Isso a põe no ar e religa o automático.

**O que a volta não desfaz:**

- **O banco.** Pedidos, preços e tabelas ficam como estão. Se a versão nova mudou o banco, fale antes com quem cuida do código.
- **As variáveis.** A versão antiga volta com os valores de quando foi montada. Se uma chave foi trocada depois, a versão antiga não alcança o banco. Nesse caso, não use a volta: peça a quem cuida do código que desfaça a mudança no `master`. Isso publica o código antigo com a chave atual.

**Treine uma vez**, antes de abrir a loja: volte, confira e desfaça a volta. No fim, o quadro **Production Deployment** tem de mostrar a versão mais nova. Se esquecer, nada mais vai ao ar sozinho.

## 9. Ligar o domínio

1. No projeto da Vercel, abra **Settings** > **Domains** > **Add Existing** e escreva o domínio, como `sualoja.com.br`. ([documentação](https://vercel.com/docs/domains/working-with-domains/add-a-domain))
2. Aceite acrescentar também o `www`. Um dos dois vira o principal, e o outro leva a ele: na tela, o que aparece como redirecionamento **não** é o principal. Anote o principal, para usar daqui em diante.
3. A tela mostra os registros que faltam: em geral, um **A** para `sualoja.com.br` e um **CNAME** para `www`. **Use os valores da tela**, que são do seu projeto.
4. Onde o domínio foi comprado, abra a zona de DNS (a lista de endereços do domínio) e crie esses registros. Se já houver um A ou CNAME para o mesmo nome, anote o antigo e troque.
   - **Já existe um site nesse domínio? Ele sai do ar quando você trocar.** Antes, tire uma foto da lista inteira.
   - No Registro.br, entre na conta, toque no domínio e procure a parte de DNS, em **Configurar zona DNS**. Para o domínio sem `www`, o nome do registro fica vazio; para o outro, é `www`. Se a tela for outra, use a [ajuda deles](https://registro.br/ajuda/).
   - **Não apague registros MX nem TXT**: são os do e-mail. E não troque os servidores DNS (*nameservers*): o e-mail do domínio pode parar.
5. Espere a tela da Vercel marcar os dois como válidos. Pode levar de minutos a um dia ou dois. O cadeado (HTTPS) é criado sozinho.
6. Em **Environment Variables**, crie `NEXT_PUBLIC_SITE_URL`, só em **Production**, com o endereço principal anotado: `https://www.sualoja.com.br`, por exemplo.
7. Publique de novo com **Redeploy**.
8. Repita as conferências da [parte 7](#7-conferir) no domínio. Depois mande o endereço para si mesmo no WhatsApp: a imagem da loja tem de aparecer.

## 10. Aparecer nos buscadores

Até aqui a loja pede para não ser listada no Google. Quando o cardápio for o de verdade e o domínio estiver ligado, libere com **um passo só**:

1. No GitHub, no ramo `master`, abra `config/brand.ts`, toque no lápis e troque `isProvisional: true` por `isProvisional: false`. Mude só essa palavra: a vírgula fica. Salve em **Commit changes**.

A publicação sai sozinha. Se a montagem falhar, o site atual continua no ar. Quando terminar, confira no endereço **principal** do domínio:

```powershell
curl.exe -sI https://www.sualoja.com.br/
curl.exe -s https://www.sualoja.com.br/robots.txt
```

- [ ] O primeiro mostra `200` na primeira linha e **não** tem a linha `x-robots-tag`. Se mostrar `307` ou `308`, você usou o endereço que só redireciona: teste o outro.
- [ ] O segundo mostra uma linha `Sitemap:` com o endereço do domínio.

Ainda aparece `x-robots-tag: noindex`?

1. Em **Deployments**, veja se a publicação nova está em **Production**. Se não, você não desfez a volta do treino ([parte 8](#8-publicar-uma-versão-nova-e-voltar-à-anterior)).
2. Se está, falta marcar **Enable access to System Environment Variables** (parte 5, passo 2) e publicar de novo.

O passo libera só o site de verdade. Endereços de teste e o computador de quem programa continuam fora dos buscadores. O Google leva de dias a semanas para listar uma loja nova.

Depois dele, a loja publicada não monta sem o banco. É uma trava: assim a demonstração nunca aparece para um cliente.

### O que ainda mostra a marca provisória

Com o banco ligado, nome, descrição, logotipo, fotos, banner, cardápio, endereço e telefone vêm do painel. **O painel não troca:**

| O que aparece | Onde | Onde se troca |
| --- | --- | --- |
| Símbolo do tacho na aba do navegador, nos favoritos e na tela inicial do celular | Loja e painel | `app/favicon.ico`, `app/icon.svg` e `app/apple-icon.png` |
| Símbolo do tacho ao lado do nome, enquanto não há logotipo | Loja e painel | `components/brand/brand-mark.tsx`. Com logotipo no painel, some da marca |
| Tacho ilustrado nas categorias, na sacola vazia, nas páginas de erro, enquanto a tela carrega e nos produtos e slides sem foto | Loja e painel | `components/brand/copper-pot.tsx` e `components/store/home/category-pots.tsx` |
| Os quatro hambúrgueres de exemplo, com os nomes Duplo, Bacon, Horta e Combo | Página inicial, só enquanto não há banner | Com um banner no painel, somem. As imagens e os nomes: `public/images/opening` e `lib/opening/acts.ts` |
| Imagem de compartilhamento sem foto: o tacho com a marca embaixo | WhatsApp e redes | `lib/share-image/share-image.ts` |
| Descrição dessa imagem para leitor de tela, que diz "Um tacho de cobre e o nome do restaurante" mesmo com logotipo | WhatsApp e redes | `app/(store)/opengraph-image.ts` |
| Nome "Tacho" e "A loja está em preparo", só se o nome ou a descrição estiver vazio no painel, ou se o painel não alcançar o banco | Loja e painel | `config/brand.ts` |

Também ficam no ar, sem ligação em nenhuma tela, as fotos do cardápio de exemplo: `public/images/products`, `public/images/ingredients` e parte de `public/images/particles`. Só as vê quem souber o endereço do arquivo. `particles/clarao.webp` é efeito do banner e deve ficar.

**O tacho é o desenho da loja, não só a marca.** Ficar com ele ou trocar é decisão do restaurante. Trocar é trabalho de código.

## 11. Cópia do banco

| | Supabase gratuito | Supabase **Pro** |
| --- | --- | --- |
| Cópia automática | **Não faz** | Uma por dia, guardada por 7 dias |
| Voltar a uma cópia | Só com cópia feita à mão | Em **Database** > **Backups** |
| O que se perde ao voltar | Tudo desde a última cópia à mão | Até um dia de pedidos |

Fontes: [cópias](https://supabase.com/docs/guides/platform/backups) e [preços](https://supabase.com/pricing). Voltar a qualquer minuto existe à parte, por cerca de US$ 100 por mês. Para uma loja só, a cópia diária costuma bastar.

**Nenhum plano copia as fotos.** A cópia guarda a lista delas, não os arquivos. Guarde as fotos originais do cardápio numa pasta sua.

**Apagar o projeto no Supabase apaga também as cópias.** Não há volta.

**Voltar a uma cópia, no Pro:** feche a loja no painel, abra **Database** > **Backups**, escolha a cópia de antes do problema e confirme. O banco fica fora do ar enquanto isso, e **tudo o que entrou depois da cópia some**, inclusive pedidos. Antes, baixe os relatórios do dia no painel. Na dúvida, chame quem cuida do código.

### Fazer uma cópia à mão

É tarefa de quem cuida do código, no computador do projeto, com o Docker aberto (o programa que o banco local usa). Faça antes de mudar o banco e, no plano gratuito, toda semana.

1. Crie uma pasta **fora do projeto**, como `C:\copias-da-loja`.
2. No Supabase, toque em **Connect** e copie o endereço do **Session pooler**. Ponha nele a senha do banco.
3. No PowerShell, na pasta do projeto:

```powershell
$banco = Read-Host "Endereço do banco"
npx supabase db dump --remote="$banco" -f C:\copias-da-loja\roles.sql --role-only
npx supabase db dump --remote="$banco" -f C:\copias-da-loja\schema.sql
npx supabase db dump --remote="$banco" -f C:\copias-da-loja\data.sql --data-only --use-copy -x "storage.buckets_vectors" -x "storage.vector_indexes"
```

4. Confira que os três arquivos existem e não estão vazios.

**`data.sql` tem nome, telefone e endereço dos clientes.** Guarde em lugar com senha, apague as cópias velhas e nunca ponha no projeto nem no GitHub.

Para usar essa cópia, siga a [página oficial](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore), sempre num projeto novo e vazio. Uma cópia que nunca foi testada pode falhar: teste uma vez.

## 12. Se algo sair do ar

**Primeiro, descubra quem parou.** Abra a loja no celular, fora do Wi-Fi do restaurante, e veja:

| O que acontece | Causa provável | O que fazer |
| --- | --- | --- |
| A loja não abre, só no seu aparelho ou no seu Wi-Fi | Internet do lugar | Use a rede do celular |
| A loja não abre em lugar nenhum | Vercel, domínio ou conta | Veja "A loja", abaixo |
| O cardápio abre, mas finalizar dá erro e o painel não carrega | Banco | Veja "O banco", abaixo |
| Quebrou logo depois de uma publicação | A versão nova | [Volte à anterior](#8-publicar-uma-versão-nova-e-voltar-à-anterior) |

**Enquanto isso, atenda por telefone** e avise nas redes.

**A loja**

1. Veja o [aviso de problemas da Vercel](https://www.vercel-status.com). Se for lá, só resta esperar.
2. Entre na Vercel e procure aviso de pagamento ou de limite de gasto.
3. Abra o endereço `.vercel.app`. Se ele abrir e o domínio não, o problema é o domínio: veja **Settings** > **Domains** e se a anuidade venceu.
4. Em **Logs**, no menu do projeto, veja os erros e passe a quem cuida do código.

**O banco**

O cardápio continua no ar com a última cópia. Quem tenta finalizar vê um aviso com o telefone, e o carrinho fica guardado. Quando o banco volta, a loja e o painel se acertam sozinhos.

1. Veja o [aviso de problemas do Supabase](https://status.supabase.com).
2. Abra o projeto no Supabase. Se estiver pausado, a tela oferece restaurar. Só acontece no plano gratuito, e os dados ficam guardados.
3. **Não publique versão nova**: a montagem lê o banco e falharia. A versão no ar continua.
4. Quando voltar, confira no painel os últimos pedidos e ligue para quem ficou pela metade.

**A chave `sb_secret_` vazou**

1. No Supabase, em **Project Settings** > **API Keys**, crie outra chave secreta. Não apague a antiga ainda.
2. Na Vercel, em **Settings** > **Environment Variables**, ponha a nova em `SUPABASE_SECRET_KEY`.
3. Em **Deployments**, faça **Redeploy** da mais nova em **Production** e espere **Ready**.
4. Entre no painel e confira um pedido.
5. Volte ao Supabase e apague a antiga, conferindo o nome e a data.
6. Avise quem cuida do código: a chave antiga pode ter sido usada. E não volte a versões de antes da troca: elas usam a chave apagada.

## 13. Lista final, antes de abrir

- [ ] Vercel e Supabase no plano pago.
- [ ] Servidor na região do banco.
- [ ] As quatro variáveis só em **Production**.
- [ ] Limite de chamadas publicado e provado com `429`.
- [ ] Domínio com cadeado, com e sem `www`.
- [ ] Volta à versão anterior treinada uma vez.
- [ ] Um pedido de verdade feito, recebido no painel e concluído. Para isso, abra a loja no painel por alguns minutos e feche de novo.
- [ ] Política de privacidade aprovada pelo restaurante, com o dia em `config/privacy.ts`. Sem ele, a página diz que é rascunho.
- [ ] `isProvisional: false`, e a loja sem `noindex`.
- [ ] Cópia do banco aparecendo em **Database** > **Backups**.

Com tudo marcado, abra a loja para valer, como mostra o [guia do painel](guia-do-painel.md#2-abrir-a-loja-pela-primeira-vez).
