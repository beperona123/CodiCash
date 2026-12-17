<div align="center">

![CodiCash](docs/media/banner.jpg)

**Aplicação full-stack de gestão financeira para acompanhar vendas, despesas e indicadores em tempo real.**

**Português** | [English](README.en.md)

![Fastify](https://img.shields.io/badge/Fastify-API%20REST-429f8d?style=flat-square&logo=fastify&logoColor=429f8d&labelColor=0b1220)
![React](https://img.shields.io/badge/React-interface%20web-429f8d?style=flat-square&logo=react&logoColor=429f8d&labelColor=0b1220)
![TypeScript](https://img.shields.io/badge/TypeScript-linguagem-429f8d?style=flat-square&logo=typescript&logoColor=429f8d&labelColor=0b1220)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-banco-429f8d?style=flat-square&logo=postgresql&logoColor=429f8d&labelColor=0b1220)
![Plataforma](https://img.shields.io/badge/plataforma-Web-da974e?style=flat-square&labelColor=0b1220)
![Tipo](https://img.shields.io/badge/tipo-gest%C3%A3o%20financeira-da974e?style=flat-square&labelColor=0b1220)

[**Abrir demonstração**](https://codicash-production.up.railway.app/) · [Arquitetura](#arquitetura) · [Decisões técnicas](#decisões-técnicas) · [Documentação](#documentação)

</div>

## Índice

- [Sobre o projeto](#sobre-o-projeto)
- [Galeria](#galeria)
- [Principais sistemas](#principais-sistemas)
- [Como usar](#como-usar)
- [Arquitetura](#arquitetura)
- [Decisões técnicas](#decisões-técnicas)
- [Rodar localmente](#rodar-localmente)
- [Documentação](#documentação)
- [Licença](#licença)

## Sobre o projeto

**CodiCash** é uma aplicação web full-stack de controle financeiro para unidades de ensino, construída em TypeScript com API em Fastify, Prisma e PostgreSQL e painel em React, disponível em [demonstração online](https://codicash-production.up.railway.app/). O sistema centraliza o cadastro de vendas e despesas, calcula automaticamente valores líquidos após deduções e apresenta indicadores e gráficos comparativos por período.

O projeto nasceu como trabalho de conclusão do curso da Codi Academy (Challenge VII). Projetei e implementei integralmente todo o back-end da aplicação, além da posterior integração full-stack, do modo demonstração com restauração automática de dados e da publicação em produção; a interface original de front-end foi desenvolvida por outra equipe do curso (Cauan Lagrotta, Mariana Carminate, Fabiano Andrade e Pedro Claret).

## Galeria

<div align="center">

<img src="docs/media/demo-interacao.gif" width="100%" alt="Navegação pelo CodiCash entre o dashboard, vendas, cadastro de nova venda e despesas">

<img src="docs/media/01-dashboard.jpg" width="49%" alt="Dashboard principal com indicadores financeiros e cursos mais vendidos"> <img src="docs/media/02-graficos.jpg" width="49%" alt="Gráficos comparativos de receitas e despesas por período">
<img src="docs/media/03-vendas.jpg" width="49%" alt="Módulo de vendas com totalizadores, filtros e lista paginada"> <img src="docs/media/04-despesas.jpg" width="49%" alt="Módulo de despesas com categorias fixas e variáveis e status de pagamento">

</div>

## Principais sistemas

- **Painel de indicadores:** consolida faturamento, despesas, balanço e ticket médio com filtros de período predefinidos ou personalizados e gráficos comparativos.
- **Gestão de vendas:** permite cadastrar, editar, filtrar por modalidade (presencial ou online) e excluir vendas, calculando descontos, impostos, comissões e taxas de cartão no servidor.
- **Gestão de despesas:** organiza despesas fixas e variáveis com data de vencimento, acompanhamento de status (pago ou pendente) e busca por descrição.
- **Autenticação e segurança:** protege o acesso com sessões por token, renovação revogável em cookie e autenticação em dois fatores opcional.
  - verificação de conta e recuperação de senha por e-mail
  - limitação de taxa por minuto para conter abuso nas rotas da API
- **Integração com Discord:** vincula a conta via OAuth2 e envia resumos financeiros periódicos por bot ou e-mail conforme a preferência do usuário.
- **Modo demonstração:** libera acesso em um clique com dados fictícios, bloqueia mutações destrutivas ou integrações externas e restaura o ambiente automaticamente a cada seis horas ou sob demanda.
- **Documentação interativa da API:** expõe todas as rotas, esquemas de entrada e respostas em uma interface Swagger servida pela própria aplicação.

## Como usar

Acesse a [demonstração online](https://codicash-production.up.railway.app/) em qualquer navegador e clique em **Entrar com conta de demonstração** na tela inicial. Você pode consultar o painel, filtrar gráficos, criar, editar e excluir vendas ou despesas fictícias e clicar em **Restaurar dados** no topo sempre que quiser voltar ao estado inicial.

Para explorar o contrato interativo da API, abra [`/docs`](https://codicash-production.up.railway.app/docs) diretamente no navegador.

## Arquitetura

A aplicação separa a interface web em React da API REST em Fastify conectada ao PostgreSQL via Prisma, e em produção um único contêiner serve tanto a interface compilada quanto os endpoints da API.

### Como os sistemas conversam

```mermaid
flowchart LR
    Usuario["Navegador"]
    Discord["Discord"]
    Email["Servidor de e-mail"]

    subgraph NUCLEO["CodiCash"]
        Interface["Painel web"]
        API["API e autenticação"]
        Demo["Modo demonstração"]
        Rotinas["Alertas agendados"]
    end

    Banco[("Banco relacional")]

    Usuario -->|"usa o painel"| Interface
    Interface -->|"requisições"| API
    API -->|"protege e restaura"| Demo
    API -->|"lê e grava"| Banco
    Rotinas -->|"consulta resumos"| Banco
    API -->|"vínculo e alertas"| Discord
    API -->|"códigos e resumos"| Email
```

## Decisões técnicas

- **Empacotamento em serviço único na produção:** a própria API serve os arquivos estáticos da interface quando compilada para nuvem, eliminando problemas de origem cruzada e reduzindo o custo de hospedagem para um único contêiner.
- **Modo demonstração seguro no servidor:** regras de interceptação bloqueiam alterações de conta e disparos externos antes mesmo de alcançar os manipuladores das rotas, mantendo o ambiente público utilizável sem risco de abuso.
- **Restauração preguiçosa com teto de registros:** os dados fictícios são renovados sob demanda no login ou após seis horas e há limite de registros por usuário de demonstração, evitando crescimento descontrolado do banco gratuito.
- **Contrato da API acoplado às rotas:** cada endpoint declara seu próprio esquema de entrada, saída e autenticação para alimentar o Swagger automaticamente, reduzindo divergência entre documentação e código.
- **Validação estrita na inicialização:** todas as variáveis de ambiente e entradas externas passam por validação de esquema antes de o servidor aceitar tráfego, falhando cedo quando falta configuração.
- **Cálculo financeiro centralizado na API:** deduções de desconto, imposto, comissão e taxa de cartão são consolidadas no servidor com precisão decimal no banco, evitando discrepâncias entre o que a tela exibe e o que fica gravado.

## Rodar localmente

### Opção 1 — Docker Compose (mais rápida)

1. Clone o repositório e suba o ambiente completo (PostgreSQL, API e interface web):
   ```bash
   git clone https://github.com/beperona123/CodiCash.git
   cd CodiCash
   docker compose up --build
   ```
2. Acesse a interface em `http://localhost:5173` e a documentação Swagger em `http://localhost:3000/docs`.

> **Modo automático (`DEMO_MODE=auto`, padrão do Compose):** se você subir o projeto sem informar credenciais reais de SMTP e Discord, a API detecta isso automaticamente e inicia em **modo demonstração** (com login rápido e dados fictícios, sem exigir integrações externas). Caso informe credenciais válidas de e-mail e Discord (ou defina `DEMO_MODE=false` em um `.env` na raiz do repositório), a aplicação sobe em **modo completo**, ativando cadastro de usuários, envio de e-mails, OAuth2/bot do Discord e jobs agendados.

### Opção 2 — Desenvolvimento local (Node.js + PostgreSQL no Docker)

1. Suba apenas o banco e configure o back-end copiando `backend/.env.example` para `backend/.env` e `backend/.env.local`:
   ```bash
   docker compose up -d db
   cd backend
   npm install
   npm run prisma:generate
   npm run prisma:migrate
   npm run dev
   ```
2. Em outro terminal, configure `frontend/.env` a partir de `frontend/.env.example` e inicie a interface web:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Acesse `http://localhost:5173` (painel) e `http://localhost:3000/docs` (Swagger).

## Documentação

A documentação técnica em `docs/` foi estruturada diretamente a partir do código-fonte e do esquema do banco de dados, mantendo um mapa vivo no repositório para acompanhar novas alterações.

| Documento | Descrição |
| --- | --- |
| [Arquitetura](docs/arquitetura.md) | Componentes do sistema, modos de execução (completo vs. demo na Railway + Neon), segurança e CI/CD. |
| [Modelo de dados](docs/dados.md) | Entidades do banco relacional, relacionamentos, enumerações e migrações. |
| [Swagger da API](https://codicash-production.up.railway.app/docs) | Referência interativa de todos os endpoints, parâmetros e respostas da API. |

A suíte automatizada do back-end executa testes de integração HTTP contra um banco PostgreSQL de teste, validando fluxos de autenticação, CRUD de vendas e despesas, indicadores e guardrails do modo demonstração.

## Licença

Este repositório está sob a licença MIT. O texto completo está em [LICENSE](LICENSE).
