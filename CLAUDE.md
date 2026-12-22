# SISTEMA DE DELIVERY E GESTÃO PARA RESTAURANTE

## Visão Geral
Sistema completo de delivery e gestão para restaurantes, construído com Next.js 16 (App Router), React 19, TypeScript e Tailwind CSS 4.

## Stack Tecnológica
- **Framework**: Next.js 16.5.3 (App Router, Server Components, Server Actions)
- **Runtime**: React 19.3.1
- **Language**: TypeScript 5.8.3
- **Styling**: Tailwind CSS 4.3.3
- **Linting**: ESLint 9 (Next.js config)
- **Package Manager**: npm

## Estrutura do Projeto
```
app/(store)/          # Rotas da loja (páginas públicas)
components/brand/     # Componentes de marca/identidade visual
components/animations/# Animações reutilizáveis
components/store/     # Componentes específicos da loja
components/ui/        # Componentes UI base (shadcn-like)
config/               # Configurações do projeto
lib/calculations/     # Regras de negócio: dinheiro, horas, região de entrega
lib/scenes/           # Cenas da loja (6 cenas implementadas)
types/                # Tipos TypeScript compartilhados
```

## Fases do Projeto

### Fase 1 - Concluída ✅
- Planejamento e arquitetura
- Regras de negócio (dinheiro, horas, região de entrega) com testes
- Abertura da loja com 6 cenas

### Fase 2 - Em Planejamento
- Carrinho e checkout
- Painel administrativo
- Integração de pagamentos
- Gestão de pedidos

## Comandos Principais
```bash
npm run dev          # Servidor de desenvolvimento (porta 3100)
npm run build        # Build de produção
npm run start        # Servidor de produção
npm run lint         # Linting
```

## Regras de Negócio (lib/calculations)
- **Money**: Manipulação de valores monetários (centavos, formatação BRL)
- **Hours**: Horário de funcionamento, verificação se loja está aberta
- **Delivery Region**: Cálculo de taxa de entrega por CEP/região

## Convenções de Código
- Server Components por padrão
- Server Actions para mutações
- TypeScript estrito
- Testes unitários para regras de negócio
- Commits seguem Conventional Commits

## Escritório de Agentes
Este projeto usa o plugin **escritorio-agentes** (v1.2.0) para orquestração de agentes:
- **GP (Gerente de Projeto)**: Orquestra, cria cards, delega para LTs
- **LT (Líder Técnico)**: Um por feature/card, conduz Dev → QA → PR → merge
- **PO (Product Owner)**: Investiga pedidos novos e cria cards
- **Dev**: Implementa código
- **QA**: Testa e valida critérios de aceite

Máximo 2 LTs em paralelo. Cada LT cuida de um único card atômico.