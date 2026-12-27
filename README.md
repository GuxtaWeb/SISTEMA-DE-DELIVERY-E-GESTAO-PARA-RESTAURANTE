# Delivery e gestão do restaurante

Loja virtual e painel administrativo de um restaurante com entrega em região limitada. Next.js, TypeScript, Tailwind CSS e Supabase, feito para publicar na Vercel.

## Situação

O projeto é construído em sete fases.

- **Fase 1, pronta:** planejamento, arquitetura, identidade visual e as regras de dinheiro, horário e região de entrega.
- **Fase 2, pronta:** a loja, com banner, cardápio, produto, carrinho e checkout.
- **Fase 3, pronta:** banco de dados, permissões, fotos, entrada do administrador e a loja lendo do banco.
- **Fase 4, pronta:** o checkout grava o pedido, o painel o recebe na hora, e o cliente acompanha pelo link, com Pix e agendamento.
- **Fase 5, pronta:** o restaurante cadastra e configura tudo sozinho pelo painel, do primeiro acesso ao primeiro pedido.
- **Fase 6, pronta:** despesas, indicadores, comparação de períodos, gráficos e arquivos para o Excel.
- **Fase 7, publicação em andamento:** segurança, acertos de tela, privacidade, preparo da publicação, testes de ponta a ponta e documentos estão prontos. A loja está no ar no endereço da Vercel, fechada. Faltam as provas em aparelhos, o Pix real e o domínio, feitos com o dono pelo [guia](docs/publicacao.md).

A loja ainda não está na internet. As tabelas e funções de todas as fases estão no projeto de verdade do Supabase, com alguns produtos de teste. Os pedidos e o tempo real foram provados só no banco local.

Sem banco ligado, a loja mostra um cardápio de **demonstração**, com um aviso em todas as páginas, e não aceita pedidos. Com banco, mostra o que está cadastrado nele; o banco local já vem com a mesma demonstração. Para usar o painel, siga o [guia](docs/guia-do-painel.md). O que entra em cada fase está em [docs/planejamento.md](docs/planejamento.md).

## Ver a loja

Precisa do [Node.js](https://nodejs.org) 22.18 ou mais novo (linhas 22, 24 ou 26). Não precisa de banco nem de configuração.

```powershell
npm ci
```

```powershell
npm run dev
```

Abra <http://localhost:3100>. Para experimentar o checkout, use o CEP de exemplo 12345-678. Para o pedido ser gravado, [ligue o banco local](#ligar-o-banco-local). O quadro da identidade visual fica em <http://localhost:3100/identidade> e só existe em desenvolvimento.

## Ligar o banco local

O banco local é um Supabase inteiro dentro do Docker, só deste projeto. Não precisa de conta nem de internet depois da primeira vez.

**1.** Instale e abra o [Docker Desktop](https://www.docker.com/products/docker-desktop/). Espere ele dizer que está pronto.

**2.** Ligue o banco. Na primeira vez, ele baixa as imagens e demora alguns minutos.

```powershell
npm run db:start
```

**3.** Crie as tabelas e carregue o cardápio de demonstração, com as fotos:

```powershell
npm run db:reset
```

**4.** Crie o arquivo de configuração:

```powershell
Copy-Item .env.example .env.local
```

**5.** Veja o endereço e as chaves do banco local:

```powershell
npx supabase status -o env
```

**6.** Abra o `.env.local` e copie três valores, sem as aspas:

| No `.env.local` | Copie de |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `API_URL` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `PUBLISHABLE_KEY` |
| `SUPABASE_SECRET_KEY` | `SECRET_KEY` |

**7.** Crie a conta de administrador. O comando pede e-mail e senha; no banco local, pode ser um e-mail inventado.

```powershell
npm run criar-admin
```

**8.** Se o `npm run dev` já estava aberto, feche com Ctrl+C e abra de novo. A loja agora lê do banco, aceita pedidos, e o painel fica em <http://localhost:3100/admin>. Para ver tudo funcionando, deixe o painel aberto em uma janela e faça um pedido em outra.

**9.** Confira se as permissões do banco estão certas:

```powershell
npm run db:test
```

Ao terminar o dia, desligue. Os dados ficam guardados.

```powershell
npm run db:stop
```

Para voltar à loja sem banco, apague os valores das três variáveis no `.env.local`.

### Bom saber

- **`db:reset` apaga tudo** o que havia no banco local, inclusive a conta de administrador. Repita o passo 7 depois dele.
- Com o banco ligado, as portas 54321 e 54322 ficam abertas para a rede. Em Wi-Fi público, desligue o banco.
- Se o Docker for fechado sem `npm run db:stop`, o banco volta sozinho na próxima vez que ele abrir.
- Mudou `supabase/config.toml`? Rode `db:stop` e `db:start`.
- Não ponha no `.env.local` variáveis que comecem com `SUPABASE_AUTH_`: a linha de comando do Supabase também lê esse arquivo, e uma delas pode reabrir o cadastro público.

### Se algo der errado

| O que aparece | O que fazer |
| --- | --- |
| "Não achei o banco local" | Abra o Docker Desktop e rode `npm run db:start` |
| Erro de porta em uso, ou acesso negado à porta | Outro programa usa 54320, 54321 ou 54322, ou o Windows as reservou. Feche o programa ou reinicie o computador |
| "Falta preencher…", com o `.env.local` preenchido | Salve o arquivo como UTF-8, sem BOM. No Bloco de Notas: Salvar como, Codificação, UTF-8 |
| "Falta preencher…" ao abrir a loja | As duas variáveis `NEXT_PUBLIC_SUPABASE_` andam juntas: preencha as duas ou nenhuma |
| A tela de entrada diz que não está ligada | Falta a `SUPABASE_SECRET_KEY`. Preencha e reinicie; na versão de produção, refaça o build |
| "Muitas tentativas" ao entrar | São 10 tentativas a cada 15 minutos. Espere, ou rode `npm run db:reset` no banco local |

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento, na porta 3100 |
| `npm run build` | Gera a versão de produção |
| `npm start` | Serve a versão de produção, na porta 3100 |
| `npm test` | Testes do código. Não precisam de banco |
| `npm run typecheck` | Confere os tipos |
| `npm run lint` | Confere o estilo do código |
| `npm run db:start`, `db:stop` | Liga e desliga o banco local |
| `npm run db:reset` | Recria o banco local, com a demonstração e as fotos |
| `npm run db:test` | Provas do banco local: tabelas, permissões, fotos, limite de tentativas, pedidos e financeiro. Precisa do banco só para ele: rode sozinho e sem pedidos nem despesas de teste |
| `npm run db:types` | Atualiza `types/database.ts` depois de mudar uma tabela |
| `npm run db:test:remoto` | Provas de permissão que não gravam nada, no banco do `.env.local`. Serve para o banco de verdade |
| `npm run check:bundle` | Prova que a chave secreta não vai ao navegador. Precisa do banco local ligado |
| `npm run e2e` | Testes de ponta a ponta, em navegadores de verdade. Precisa do banco local só para ele e, na primeira vez, [dos navegadores](docs/arquitetura.md#12-testes) |
| `npm run criar-admin` | Cria o administrador ou troca a senha dele, no banco do `.env.local` |

Dois comandos menos usados: `npx supabase db reset --no-seed --yes` recria o banco sem o cardápio de demonstração, e `npx vitest run services/demo/seed.test.ts -u` refaz o `supabase/seed.sql` depois de mudar a demonstração.

## Onde está cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `app/(store)` | Páginas da loja |
| `app/admin` | Entrada e páginas do painel |
| `app/(store)/pedido-exemplo`, `app/painel-exemplo` | A página do pedido e o painel com dados inventados, só em desenvolvimento |
| `app/api/catalogo` | O cardápio em JSON, para o carrinho |
| `components/brand` | Símbolo, logotipo e o tacho |
| `components/animations` | Fundo das cenas, vapor, explosão do banner e o prato que voa até o carrinho |
| `components/store` | As telas da loja, uma pasta por parte: `banner`, `home`, `menu`, `product`, `cart`, `checkout`, `order` e outras |
| `components/admin` | As telas do painel, uma pasta por parte: `orders`, `products`, `finance`, `expenses`, `reports` e outras |
| `components/ui` | Base do shadcn/ui e campos de formulário |
| `config` | Marca, fontes, menu, endereço do site, cabeçalhos de segurança e o dia em que a política de privacidade foi aprovada |
| `hooks` | O que a tela precisa saber do navegador |
| `lib` | Regras de negócio, com testes ao lado: dinheiro, horário, entrega, cardápio, carrinho, checkout, pedidos, Pix e financeiro. Em `lib/supabase`, as conexões com o banco; em `lib/utils`, o gerador de CSV e outras peças pequenas |
| `services` | De onde vêm os dados: `services/db` lê o banco, `services/demo` é o cardápio de exemplo, `services/orders.ts` cria o pedido e os `services/panel-*.ts` leem e gravam o que é do painel |
| `scripts` | Os comandos do banco, do administrador, da chave e dos testes de ponta a ponta |
| `supabase` | Tabelas e permissões (`migrations`), a demonstração (`seed.sql`) e as provas em SQL (`tests`) |
| `tests/db` | Provas do banco pela API, como um visitante ou um invasor faria |
| `tests/e2e` | Testes de ponta a ponta, com a configuração em `playwright.config.ts` |
| `types` | Tipos do domínio e do banco |
| `proxy.ts` | Renova a sessão do painel e leva à entrada quem não entrou |
| `.github/workflows` | Testes, tipos, lint e build a cada envio ao GitHub |

## Convenções

- Nomes no código em inglês; rotas, textos, comentários e documentos em português.
- Dinheiro é sempre um número inteiro de centavos.
- Regra de negócio nasce com teste e não lê banco, relógio nem ambiente.
- Tabela nova nasce com permissões na mesma migration e com teste em `supabase/tests`.
- A chave secreta só é lida por `getSecretKey`, em `lib/supabase/secret.ts`.
- Toda página e toda ação do painel começam com `requireAdmin()`.
- A dependência entra no `package.json` na fase que a usa.

## O que falta configurar

- **Supabase de verdade.** Para montar outro, o passo a passo está na [Fase 3](docs/fase-3.md#6-o-que-só-o-dono-pode-fazer).
- **Marca.** "Tacho" é um nome provisório, em `config/brand.ts`. Enquanto for, o site pede aos buscadores que não o indexem. O que mostra a marca provisória e o passo que libera a loja estão no [guia da publicação](docs/publicacao.md#10-aparecer-nos-buscadores).
- **Todo o resto** (fotos, cardápio, horários, bairros, Pix, domínio): a lista, com a fase em que cada item faz falta, está no [planejamento](docs/planejamento.md#6-dados-do-restaurante).

Senhas e chaves nunca vão para o Git, para mensagens nem para prints.

## O que ainda é limite

- **Sem prova:** um Pix pago em aplicativo de banco, celular de verdade e leitor de tela. São provas da [publicação](docs/fase-7.md#6-publicação-com-o-dono).
- **Pix:** quem confirma é uma pessoa, olhando o banco. O sistema não vê o pagamento nem devolve dinheiro.
- **Pedido novo:** o aviso só toca com o painel aberto.
- **Senha esquecida:** não há recuperação na tela. Quem cuida do sistema troca com `npm run criar-admin`.
- **Tamanho:** é feito para um restaurante só, com um endereço.

A lista completa está na [arquitetura](docs/arquitetura.md#13-limites-conhecidos), e a de quem usa o painel, no [guia](docs/guia-do-painel.md#12-o-que-o-sistema-não-faz).

## Documentos

- [Guia do painel](docs/guia-do-painel.md): para quem cuida da loja, do primeiro acesso ao dia a dia
- [Guia da publicação](docs/publicacao.md): pôr a loja no ar, conferir, voltar atrás, guardar cópia e o que fazer se algo cair
- [Planejamento](docs/planejamento.md): fases, telas, lacunas do pedido, custos e riscos
- [Fase 3](docs/fase-3.md): banco, login e segurança, em cards, e o que ela deixa para as próximas fases
- [Fase 4](docs/fase-4.md): pedidos, Pix, painel, acompanhamento e agendamento, e o que ela deixa para as próximas fases
- [Fase 5](docs/fase-5.md): cadastros, configurações e primeiro acesso no painel, e o que ela deixa para as próximas fases
- [Fase 6](docs/fase-6.md): despesas, indicadores, relatórios e arquivos para o Excel, e o que ela deixa para as próximas fases
- [Fase 7](docs/fase-7.md): segurança, privacidade, testes e publicação, e o que falta fazer com o dono
- [Arquitetura](docs/arquitetura.md): banco, caminho do pedido, dinheiro, segurança, desempenho
- [Decisões](docs/decisoes.md): o que foi escolhido, o que foi descartado e por quê
- [Identidade visual](docs/identidade-visual.md): cenas, letras, superfícies e especificação das fotos
