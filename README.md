# Delivery e gestão do restaurante

Loja virtual e painel administrativo de um restaurante com entrega em região limitada. Next.js, TypeScript, Tailwind CSS e Supabase, feito para publicar na Vercel.

## Situação

O projeto é construído em sete fases. A **Fase 1** está pronta:

- planejamento, arquitetura, decisões e identidade visual documentados;
- regras de dinheiro, horário e região de entrega, com testes;
- abertura da loja com seis cenas, página de endereço não encontrado e telas de erro.

Ainda não há cardápio, carrinho, pedidos, painel nem banco de dados. O que entra em cada fase está em [docs/planejamento.md](docs/planejamento.md).

## Rodar no computador

Precisa do Node.js 22 ou mais novo.

```powershell
npm install
```

```powershell
npm run dev
```

Abra <http://localhost:3100>. O quadro da identidade visual fica em <http://localhost:3100/identidade> e só existe em desenvolvimento.

Nenhuma variável de ambiente é obrigatória na Fase 1. A partir da Fase 3, copie `.env.example` para `.env.local` e preencha.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento, na porta 3100 |
| `npm test` | Testes das regras de negócio, do contraste das cenas e dos botões |
| `npm run typecheck` | Confere os tipos |
| `npm run lint` | Confere o estilo do código |
| `npm run build` | Gera a versão de produção |
| `npm start` | Serve a versão de produção, na porta 3100 |

## Onde está cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `app/(store)` | Páginas da loja |
| `components/brand` | Símbolo, logotipo e o tacho |
| `components/animations` | Fundo das cenas e vapor |
| `components/store` | Palco, título e seletor de cenas |
| `components/ui` | Base do shadcn/ui |
| `config` | Marca, fontes e endereço do site |
| `lib/calculations` | Dinheiro, totais do pedido, horário e entrega |
| `lib/scenes` | Paletas das cenas e verificação de contraste |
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
- [Arquitetura](docs/arquitetura.md): banco, caminho do pedido, dinheiro, segurança, desempenho
- [Decisões](docs/decisoes.md): o que foi escolhido, o que foi descartado e por quê
- [Identidade visual](docs/identidade-visual.md): cenas, letras, superfícies e especificação das fotos
