# Cash entities

What every column of the cash tables is for. The entity files next to this one
are the source of truth — when a column changes there, change it here in the
same commit.

## `cash_accounts` — where the money sits

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `1` |
| `name` | the account's name. **Unique** | `Kassa (naqd)` |
| `currency` | the one currency this account holds, `UZS` or `USD`. **Cannot be changed** once created — the account may already hold money | `UZS` |
| `sort_order` | position in lists, smallest first | `0` |
| `is_active` | `false` closes the account: nothing new can be written into it, its history stays | `true` |
| `created_at` / `updated_at` | when the row was written | — |

## `cash_categories` — what the money was for

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `4` |
| `name` | the category's name. **Unique within its side** — the same word may name both a receipt and a payment | `Sotuv` |
| `direction` | which side of the ledger it belongs to: `IN` or `OUT`. **Cannot be changed** once rows may name it | `IN` |
| `is_active` | `false` retires the category: new entries cannot use it, old ones keep it | `true` |
| `created_at` / `updated_at` | when the row was written | — |

## `cash_transactions` — the ledger

One row is one fact that happened, and it is **never edited or deleted**. A
wrong row is cancelled by a new row that reverses it.

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `128` |
| `number` | the entry's number people see. Unique, from its own yearly counter | `CASH-2026-000128` |
| `account_id` | which account the money went into or out of | `1` |
| `date` | the business day, sent by the client — the server keeps no calendar of its own | `2026-09-29` |
| `direction` | `IN` — money came in, `OUT` — money went out | `IN` |
| `amount` | how much. **Always positive** — `direction` carries the sign | `500000.00` |
| `currency` | the account's currency, copied onto the row when it was written | `UZS` |
| `rate` | the day's exchange rate, frozen on a non-UZS account so a later rate correction cannot move the row. Empty on a UZS account | `12650.00` or empty |
| `category_id` | what the money was for. Empty only on a transfer | `4` |
| `ref_type` | what caused the row: `MANUAL`, `TRANSFER`, `ORDER`, `ORDER_RETURN` | `ORDER` |
| `ref_id` | the order or return behind it. Deliberately not a foreign key — it points at different tables | `17` |
| `transfer_id` | pairs the two rows of one transfer — out of one account, into another | `9f1c…` or empty |
| `reverses_transaction_id` | the row this one cancels. **Unique** — a row is cancelled once, and a reversal is never reversed | `127` or empty |
| `client_ref` | a key the client generates once per entry. Sent twice, the same request returns the first row instead of writing the money twice. Unique | `a1b2c3…` |
| `note` | free text | `Xato yozuv` |
| `created_by` | who wrote it | `3` |
| `created_at` / `updated_at` | when the row was written. `updated_at` always equals `created_at` — rows are never updated | — |

Every row names its category except a transfer, and the category's side must
match the row's — an `OUT` category cannot record money coming in. A reversal
is the one exception: it keeps the category of the row it cancels, so a report
by category nets the two out.

## `cash_account_balances` — how much each account holds now

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `1` |
| `account_id` | the account. **Unique** — one balance per account | `1` |
| `amount` | what the account holds: its `IN` rows minus its `OUT` rows | `380000.00` |
| `created_at` / `updated_at` | when the balance first appeared and last moved | — |

This table is a **cache**, not a second truth. Every ledger row adds to it
inside the same database transaction, so the two never disagree; and it can be
thrown away and rebuilt from `cash_transactions` alone — the e2e suite does
exactly that. It is never written by hand.

It earns its place for two reasons: reading one row is instant where summing a
growing ledger is not, and the rule that **an account can never go below zero**
needs one current number to lock and check before money leaves.

## One day at the till

| What happened | Row in `cash_transactions` | `Kassa` balance |
|---|---|---|
| a sale, paid in cash | `IN 500 000`, category Sotuv, `ref_type = ORDER` | 500 000 |
| rent paid | `OUT 120 000`, category Ijara, `MANUAL` | 380 000 |
| 100 000 moved to the card | `OUT 100 000` here + `IN 100 000` on Karta, one `transfer_id` | 280 000 |
| the rent row was a mistake | `IN 120 000`, `reverses_transaction_id` → the rent row | 400 000 |

Nothing was edited: four facts, five rows, and the balance is their sum.
