# Modelo de Dados — CodiCash

Documentação do banco de dados **PostgreSQL** gerenciado via **Prisma ORM** (`backend/prisma/schema.prisma`). Para a visão geral da arquitetura e dos endpoints da API, veja [`docs/arquitetura.md`](arquitetura.md).

## Diagrama entidade-relacionamento

```mermaid
erDiagram
    User ||--o{ Sale : "cria (created_by)"
    User ||--o{ Expense : "cria (created_by)"
    User ||--o{ refreshtokens : "possui (userId)"
    User ||--o{ AuthState : "inicia OAuth (userId)"
    User ||--o{ TwoFactorRequest : "solicita 2FA (userId)"

    User {
        char36 id PK
        varchar email UK
        varchar name
        boolean two_factor_enabled
        boolean notification_email_enabled
        boolean notification_discord_enabled
        varchar discordId UK
    }

    Sale {
        char36 id PK
        varchar client_name
        varchar course
        CourseType course_type
        decimal course_value
        decimal discount_value
        decimal taxes_value
        decimal commission_value
        decimal card_fee_value
        decimal total_value
        char36 created_by FK
    }

    Expense {
        char36 id PK
        date due_date
        varchar description
        ExpenseCategory category
        decimal value
        ExpenseStatus status
        char36 created_by FK
    }

    refreshtokens {
        char36 id PK
        varchar tokenHash
        char36 userId FK
        boolean is_revoked
    }

    AuthState {
        char36 state PK
        string userId FK
        datetime expiresAt
    }

    TwoFactorRequest {
        string id PK
        char36 userId FK
        string codeHash
        boolean consumed
        datetime expiresAt
    }
```

## Tabelas e responsabilidades

| Model Prisma | Tabela SQL | Propósito e campos-chave | Índices / Restrições |
|---|---|---|---|
| `User` | `users` | Conta de usuário, hash de senha (`password_hash`), preferências de 2FA e notificações (e-mail/Discord) e vínculo opcional `discordId` / `discordName` | `email` único, `discordId` único |
| `Sale` | `sales` | Registro de venda de curso com dados do cliente, valor bruto (`course_value`), deduções (`discount_value`, `taxes_value`, `commission_value`, `card_fee_value`) e valor líquido (`total_value`) em `Decimal(10, 2)` | `idx_sales_created_by` em `created_by` |
| `Expense` | `expenses` | Despesa com data de vencimento (`due_date`), descrição, categoria, valor `Decimal(10, 2)` e status de pagamento | `idx_expenses_created_by` em `created_by` |
| `refreshtokens` | `refreshtokens` | Sessões de refresh token armazenadas por hash (`tokenHash`), expiração, último uso e flag de revogação (`is_revoked`) | `idx_refresh_token_user` em `userId` |
| `AuthState` | `AuthState` | Estado temporário (UUID com `expiresAt`) validado no callback do fluxo OAuth2 do Discord | PK em `state`, FK para `users(id)` |
| `TwoFactorRequest` | `two_factor_requests` | Solicitações temporárias de código 2FA armazenadas por hash (`codeHash`), controle de uso único (`consumed`), IP e expiração | `idx_two_factor_user` em `userId` |

## Enums de domínio

| Enum | Valores | Uso |
|---|---|---|
| `CourseType` | `presencial`, `online` | Classificação de modalidade em `Sale.course_type` |
| `ExpenseCategory` | `fixa`, `variavel` | Classificação de natureza em `Expense.category` |
| `ExpenseStatus` | `pago`, `pendente` | Situação de pagamento em `Expense.status` |

## Migrações e variáveis de conexão

- **Migrações:** versionadas em `backend/prisma/migrations/` e aplicadas em desenvolvimento via `npm run prisma:migrate` ou em produção via `prisma migrate deploy` no `backend/entrypoint.sh`.
- **Conexão:** configurada por `DATABASE_URL` (e `DIRECT_URL` opcional para migrações quando o runtime usa connection pooler no Neon, conforme [`docs/arquitetura.md`](arquitetura.md)).
