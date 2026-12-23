# Delivery e gestão do restaurante

Loja virtual e painel administrativo de um restaurante com entrega em região limitada. Next.js, TypeScript, Tailwind CSS e Supabase, feito para publicar na Vercel.

## Situação

O projeto é construído em sete fases. As duas primeiras estão prontas:

- **Fase 1:** planejamento, arquitetura, identidade visual e as regras de dinheiro, horário e região de entrega;
- **Fase 2:** a loja, com banner, cardápio, produto, carrinho e checkout.

A loja funciona com um cardápio de **demonstração**, e um aviso diz isso em todas as páginas. O checkout confere tudo, mas **ainda não envia o pedido a ninguém**: não há banco de dados nem painel. O que entra em cada fase está em [docs/planejamento.md](docs/planejamento.md).

## Rodar no computador

Precisa do Node.js 22 ou mais novo.

```powershell
npm install
```

```powershell
npm run dev
```

Abra <http://localhost:3100>. O quadro da identidade visual fica em <http://localhost:3100/identidade> e só existe em desenvolvimento.

Nenhuma variável de ambiente é obrigatória até a Fase 3. A partir dela, copie `.env.example` para `.env.local` e preencha.

Para experimentar o checkout, use o CEP de exemplo 12345-678.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento, na porta 3100 |
| `npm test` | Testes das regras de negócio, do cardápio de exemplo, do contraste das cenas e dos botões |
| `npm run typecheck` | Confere os tipos |
| `npm run lint` | Confere o estilo do código |
| `npm run build` | Gera a versão de produção |
| `npm start` | Serve a versão de produção, na porta 3100 |

## Onde está cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `app/(store)` | Páginas da loja |
| `components/brand` | Símbolo, logotipo e o tacho |
| `components/animations` | Fundo das cenas, vapor, explosão do banner e o prato que voa até o carrinho |
| `components/store` | As telas da loja, uma pasta por parte: `banner`, `home`, `menu`, `product`, `cart`, `checkout` |
| `components/ui` | Base do shadcn/ui e campos de formulário |
| `config` | Marca, fontes, menu e endereço do site |
| `hooks` | O que a tela precisa saber do navegador |
| `lib` | Regras de negócio, com testes ao lado: dinheiro, horário, entrega, cardápio, carrinho e checkout |
| `services` | De onde vêm os dados. Hoje, da pasta `demo`; na Fase 3, do banco |
| `types` | Tipos do domínio |

## Convenções

- Nomes no código em inglês; rotas, textos, comentários e documentos em português.
- Dinheiro é sempre um número inteiro de centavos.
- Regra de negócio nasce com teste e não lê banco, relógio nem ambiente.
- A dependência entra no `package.json` na fase que a usa.

## O que falta configurar

- **Marca.** "Tacho" é um nome provisório, em `config/brand.ts`. Enquanto for, o site pede aos buscadores que não o indexem.
- **Supabase.** A partir da Fase 3: as três variáveis descritas em `.env.example`.
- **Todo o resto** (fotos, cardápio, horários, bairros, Pix, domínio): a lista, com a fase em que cada item faz falta, está no [planejamento](docs/planejamento.md#6-o-que-preciso-de-você).

## Documentos

- [Planejamento](docs/planejamento.md): fases, telas, lacunas do pedido, custos e riscos
- [Fase 3](docs/fase-3.md): a próxima etapa, em cards: banco, login e segurança
- [Arquitetura](docs/arquitetura.md): banco, caminho do pedido, dinheiro, segurança, desempenho
- [Decisões](docs/decisoes.md): o que foi escolhido, o que foi descartado e por quê
- [Identidade visual](docs/identidade-visual.md): cenas, letras, superfícies e especificação das fotos
