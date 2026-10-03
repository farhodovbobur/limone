# Phase 5 — Sales & Cash

> **Status:** Design — for review
> **Last updated:** 2026-09-19
> **Stack:** NestJS 11 · PostgreSQL 18 · TypeORM · Zod (`nestjs-zod`) · React 19 admin (`apps/admin`)
> **Related:** `../BUSINESS_PLAN.md` (§4.6–4.8, §6, §12 #1), `./PHASE_2_FINISHED_GOODS.md` (ledger pattern, Money pattern), `./PHASE_0_FOUNDATION.md` (§6 authorization matrix)
> **Note:** This English document is canonical; `PHASE_5_SALES_CASH_UZ.md` is a translation.

---

## 1. Goal

Sell a garment out of stock, take the money for it, and know at any moment how
much money is in which account and where it came from.

Two things the workshop cannot see today: **revenue** and **cash**. A sale
currently leaves the building as a warehouse `ISSUE` — the pieces leave the
shelf and nothing records who bought them, for how much, or into which pocket
the money went. This phase closes both gaps with the same discipline Phase 2
used for stock: an append-only ledger and a balance that can be rebuilt from it.

**Built third** — after Phase 0 and Phase 2, before Phases 1 and 3 (owner
decision 2026-09-19). Nothing here needs materials or production; everything it
consumes was built in Phase 2.

---

## 2. The module boundary — why Phase 3 is optional

**Owner decision 2026-09-19:** this system must be installable in a shop that
only resells finished clothing. Such a shop has no workshop, no tailoring, no
production orders — and it must still use catalog, warehouse, sales and cash
**without a single feature it cannot reach**.

That makes Phase 3 (individual tailoring) an **optional add-on**, not a layer
the rest of the system stands on. Four rules keep it that way:

```
      ADD-ON (optional)                     CORE (always present)
   ┌──────────────────────┐             ┌────────────────────────────┐
   │ Production           │ ──knows──▶  │ Catalog · Warehouse        │
   │ ProductionOrder      │             │ Sales · Cash               │
   │ CustomerMeasurement  │             │                            │
   └──────────────────────┘             └────────────────────────────┘
                                           does not know the add-on
```

1. **No column in the core points at the add-on.** `orders` has no
   `production_order_id`. The link is `production_orders.order_id`, nullable,
   owned by the add-on.
2. **The core's order status carries no production states.** Core:
   `NEW → CONFIRMED → FULFILLED | CANCELLED`. "Cutting", "sewing", "ready" are
   the production module's own status, on its own row.
3. **`SalesModule` never imports `ProductionModule`.** Where they must meet,
   the core emits an event (`OrderConfirmed`) and the add-on listens. With the
   add-on absent nobody listens and nothing breaks — the Laravel
   event/listener relationship, in that direction only.
4. **Measurements belong to tailoring.** `customer_measurements` ships with
   Phase 3, not here. A shop should not be given an empty table it can never
   fill.

`OrderType.CUSTOM` stays in the enum so the add-on has a value to key on, and
the core does nothing with it: a CUSTOM order is simply one the core will not
fulfil by itself.

---

## 3. Scope

**In:** cash accounts, an append-only cash ledger with categories, the daily
cash report, customers (optional per sale), orders of type READY_MADE, order
items priced from the price list, payment split across accounts, stock leaving
through the existing warehouse ledger, returns, and the screens for all of it.

**Out:** debt and partial payment (owner decision 2026-09-19 — a sale is paid in
full), fiscal receipts and OFD integration (owner decision 2026-09-19 — not
required), cashier shifts (owner decision 2026-09-19), custom orders and
measurements (Phase 3), supplier payables (BUSINESS_PLAN §12 #3), online orders
(Phase 6), notifications (deferred with them).

---

## 4. Locked decisions applied here

| | Decision | Consequence, accepted |
|---|---|---|
| S1 | **A sale is paid in full, at the moment of sale.** Payments sum exactly to the order total or the order does not become FULFILLED | No customer balance, no ageing report, no "he'll pay Friday". When debt is wanted it arrives as its own planned change, not as a nullable column nobody validates |
| S2 | **Several cash accounts** — cash UZS, cash USD, card/bank — each with its own currency | Every money row names its account, so "how much is in the till" and "how much came by card" are the same question asked of one ledger |
| S3 | **Payment is not a second money truth.** A payment *is* a cash transaction whose reference is the order | The money in the daily report and the money on the order can never disagree, because there is one row |
| S4 | **The cash ledger is append-only.** A wrong row is cancelled by its reversal, never edited or deleted | Same rule as the stock ledger (§PHASE_2 6). Yesterday's report cannot silently change |
| S5 | **The selling price comes from the price list**, as of the sale date; the client cannot send a price | A cheaper sale is expressed as a *discount*, which is a number reports can see, rather than a quietly different price |
| S6 | **Stock leaves through the existing warehouse ledger** as a `SALE` document | Balances stay the one source of truth; a sale cannot create the "sold but still on the shelf" state |
| S7 | **Split tender is allowed** — part cash, part card — as long as the parts sum to the total | A real shop takes 200 000 in cash and the rest by card without inventing a second order |
| S8 | **A customer is identified by phone, not by name** (owner decision 2026-09-29). `name` is not unique — two "Dilnoza" are an ordinary Tuesday. `phone` is optional but unique, stored in one international shape (E.164: `+` and the country code, any country) however it was typed: `+998 (90) 123-45-67` is stored as `+998901234567` | A number typed without its country code is refused, because "any country" leaves nothing to guess it from. The phone is decided now, not in Phase 6, because every customer the shop enters from today is data a storefront account will later have to find |
| S9 | **Storefront sign-in lives in its own table, `customer_accounts`, 1:1 with `customers`** (owner decision 2026-09-29, sealed for Phase 6). `customers` stays the record the shop owns — the walk-in buyer, the seller's note; the account is the credentials the buyer controls. A walk-in customer has no account row at all | Three rules come with it and are not negotiable in the Phase 6 design: **(1)** a customer token is signed with its **own secret**, so it can never pass the staff `JwtAuthGuard` — today `/auth/me` and `/auth/sessions` check no role at all; **(2)** an account may attach to an existing customer only after the phone is **verified** (an SMS code) — otherwise typing someone's number shows you their purchase history; **(3)** deleting an account deletes the credentials, never the customer or the orders the books depend on |
| S10 | **A sale's stock is undone only by a return** (2026-10-03). The warehouse refuses to reverse a `SALE` or `RETURN` document or correct one of its lines — those documents belong to sales | Before this rule, reversing a sale's document from the movements screen put the pieces back while the order and the money still said "sold" |
| S11 | **A refund is computed, never typed.** Each returned piece gives back what was paid for it — the line's `total` shared across its pieces — and the return that closes a line gives back exactly what is left of it, so a fully returned line refunds to the tiyin what it took. Refunds go back in the sale's currency, may be split across accounts like the payment was, and a return cannot be dated before its sale | Three pieces sold for 290 000 refund as 96 666.67, 96 666.67 and 96 666.66 — never three times 96 666.67, which would pay out a tiyin that was never taken |

---

## 5. Data model

### 5.1 Cash

**`cash_accounts`** — where money sits.

| Column | Type | Note |
|---|---|---|
| `id` | serial | |
| `name` | varchar(100) | "Kassa (naqd)", "Karta", "Bank" |
| `currency` | varchar(3) | `UZS` \| `USD`, the account's own currency |
| `is_active` | boolean | a closed account keeps its history |
| `sort_order` | int | list order |

**`cash_categories`** — what the money was for.

| Column | Type | Note |
|---|---|---|
| `id` | serial | |
| `name` | varchar(100) | "Sotuv", "Ijara", "Oylik", "Transport" |
| `direction` | varchar(3) | `IN` \| `OUT` — a category belongs to one side |
| `is_active` | boolean | |

**`cash_transactions`** — the ledger. One row is one fact and is never updated.

| Column | Type | Note |
|---|---|---|
| `id` | serial | |
| `number` | varchar(30) unique | `CASH-2026-000001`, from `document_counters` |
| `account_id` | int | RESTRICT |
| `date` | date | supplied by the caller (D19) |
| `direction` | varchar(3) | `IN` \| `OUT` |
| `amount` | numeric(14,2) | always positive; `direction` carries the sign |
| `currency` | varchar(3) | the account's currency, copied for reading |
| `rate` | numeric(14,2) null | the day's rate when the currency is not UZS |
| `category_id` | int null | null only for transfers |
| `ref_type` | varchar(20) null | `ORDER` \| `ORDER_RETURN` \| `TRANSFER` \| `MANUAL` |
| `ref_id` | int null | the order or return behind it |
| `transfer_id` | uuid null | pairs the two rows of one transfer |
| `reverses_transaction_id` | int null | unique where not null — a row is cancelled once |
| `client_ref` | varchar(64) null unique | idempotency, as on warehouse documents |
| `note` | text null | |
| `created_by` | int | |

**`cash_account_balances`** — derived, one row per account, rebuildable by
replaying the ledger. Never written by hand.

### 5.2 Sales

**`customers`** — optional on a sale.

| Column | Type | Note |
|---|---|---|
| `id` | serial | |
| `name` | varchar(150) | not unique (S8) |
| `phone` | varchar(16) null unique | E.164, normalised on the way in (S8); many customers may have none |
| `note` | text null | |
| `is_active` | boolean | |

**`orders`**

| Column | Type | Note |
|---|---|---|
| `id` | serial | |
| `number` | varchar(30) unique | `SALE-2026-000001` |
| `type` | varchar(12) | `READY_MADE` (Phase 3 adds `CUSTOM`) |
| `channel` | varchar(10) | `SHOP` \| `ADMIN` (Phase 6 adds `ONLINE`) |
| `status` | varchar(12) | `NEW` \| `CONFIRMED` \| `FULFILLED` \| `CANCELLED` |
| `date` | date | |
| `customer_id` | int null | a walk-in sale has none |
| `currency` | varchar(3) | the currency the order is written in |
| `rate` | numeric(14,2) null | frozen when the currency is not UZS |
| `document_id` | int null | the warehouse `SALE` document that moved the stock |
| `client_ref` | varchar(64) null unique | idempotency |
| `note` | text null | |
| `created_by` | int | |

**`order_items`**

| Column | Type | Note |
|---|---|---|
| `id` | serial | |
| `order_id` | int | CASCADE |
| `variant_id` | int | RESTRICT |
| `qty` | int | > 0 |
| `price` | numeric(14,2) | one piece, taken from the price list as of `orders.date` — the same meaning as `product_prices.price` |
| `discount` | numeric(14,2) | ≥ 0, ≤ `price × qty`; default 0 |
| `total` | numeric(14,2) | `price × qty − discount` |

**The order's total is not stored** (owner decision 2026-09-29). It is `SUM(order_items.total)`, read through the `order_id` index: items never change after a sale, so a stored copy could only ever disagree with them. The API still answers with a `total` on every order — computed, not kept. A future order-level amount (a delivery fee in Phase 6, an order-wide discount) arrives as its own column, never as a stored total.

**One word, one meaning, across the whole database** (owner decision 2026-09-29): `price` is always one piece at the selling price, `cost` is always *tannarx*, `total` is always a computed sum of a row or its lines. `cost` is deliberately absent from `order_items` until a profit report needs the cost in force at the sale — it then arrives under that name and that meaning.

**`order_returns`** — one taking-back of goods from one order.

| Column | Type | Note |
|---|---|---|
| `id` | serial | |
| `number` | varchar(30) unique | `RETURN-2026-000003` |
| `order_id` | int | RESTRICT, indexed — an order can be returned in several parts |
| `date` | date | not before the order's date |
| `document_id` | int null | the warehouse `RETURN` document that put the pieces back |
| `client_ref` | varchar(64) null unique | idempotency |
| `note` | text null | |
| `created_by` | int | |

**`order_return_items`**

| Column | Type | Note |
|---|---|---|
| `id` | serial | |
| `order_return_id` | int | CASCADE, indexed |
| `order_item_id` | int | RESTRICT, indexed — the sold line being taken back |
| `qty` | int | > 0; together with earlier returns, never more than the line sold |
| `total` | numeric(14,2) | the refund for these pieces (S11) |

A return writes a stock document and cash `OUT` rows; it never edits the
original order. Like the order, it stores no total — it is
`SUM(order_return_items.total)`. The order's row is locked while a return is
checked and written: without that lock, six clerks returning the last piece at
once were all accepted (measured), because each read "nothing returned yet"
before the first committed.

---

## 6. The invariant

Phase 2 proved one rule for stock and this phase repeats it for money:

> The ledger is the truth. Every balance is a cached replay of it, and the
> system must be able to throw the cache away and rebuild it.

Concretely:

- `cash_account_balances` equals a from-scratch replay of `cash_transactions`,
  verified by truncating and rebuilding — the acceptance test Phase 2 already
  runs for `warehouse_product_balances`.
- A correction is a new row, never an edit. `reverses_transaction_id` is unique
  where not null, so one row cannot be cancelled twice.
- An account's balance may not go negative when the account is cash: money that
  is not in the till cannot leave it. A bank account may, if the owner wants
  overdrafts — **open question #3**.

---

## 7. Selling, step by step

```
POST /api/orders
  1. validate  — variants active, quantities positive, prices exist for the date
  2. price     — each line's price read from the price list, never from the client
  3. stock     — warehouse SALE document written through the existing ledger,
                 refusing to take more pieces than the shelf holds
  4. money     — one cash transaction per tender, ref_type = ORDER
  5. total     — payments must sum exactly to the order total (S1)
  → all five in one transaction; any failure leaves no order, no movement, no money
```

A return reverses the three writes in the same order and for the same reasons:
the pieces come back through a stock document, the money leaves through a cash
`OUT` row, and the original order keeps its history.

---

## 8. Currency

The Money pattern of Phase 2 carries over unchanged: an amount, its currency,
and the rate frozen at the moment it was written (`src/shared/money.ts`). A
garment priced in USD and paid for in UZS stores the day's rate on the order, so
a later correction to that `exchange_rates` row cannot move yesterday's revenue.

Each cash account has one currency, so paying UZS into the USD till is not a
rounding question — it is not expressible.

---

## 9. API endpoints

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/cash-accounts` | cash readers | list, with current balances |
| POST/PATCH | `/cash-accounts` | cash editors | add, rename, deactivate |
| GET/POST/PATCH | `/cash-categories` | cash editors | reference CRUD |
| GET | `/cash-transactions` | cash readers | filter by account, date range, category, direction |
| POST | `/cash-transactions` | cash editors | a manual IN or OUT |
| POST | `/cash-transactions/transfer` | cash editors | two rows, one `transfer_id` |
| POST | `/cash-transactions/:id/reverse` | cash editors | cancel one row |
| GET | `/cash-report/daily` | cash readers | per account: opening, ins and outs by category, closing |
| GET/POST/PATCH | `/customers` | sales | reference CRUD |
| GET | `/orders` | sales | filter by date, customer, status, channel |
| POST | `/orders` | sales | the five steps of §7, one transaction |
| GET | `/orders/:id` | sales | the order, its items, its money |
| POST | `/orders/:id/cancel` | sales | only while `NEW`; a fulfilled order is returned, not cancelled |
| POST | `/orders/:id/returns` | sales | partial or whole |

Role sets follow the existing pattern (`*.roles.ts`); the matrix itself is
settled when the screens are built (owner decision 2026-09-19: not now).

---

## 10. Frontend screens (`apps/admin`)

1. **Sell** (`/sales/new`) — the working screen: scan or search a garment, it
   lands as a line with its price, quantity and optional discount; the tender
   panel splits the total across accounts; one button writes it.
2. **Sales list** (`/sales`) — day, customer, channel, total; a row opens the
   order with its money and its stock document.
3. **Return** (`/sales/:id/return`) — the order's lines with a quantity box.
4. **Cash** (`/cash`) — accounts with balances, the ledger below, filters by
   date, category and direction.
5. **Cash entry** — a drawer for a manual IN/OUT and one for a transfer.
6. **Daily report** (`/cash/report`) — one day, one account or all: opening,
   ins by category, outs by category, closing.
7. **Customers** (`/customers`) — reference CRUD.

---

## 11. Acceptance criteria (Definition of Done)

- [x] A sale writes the order, the stock movement and the money in one
      transaction; a failure at any step leaves none of the three.
- [x] Selling more pieces than the shelf holds is refused, with the same guard
      the issue document already uses.
- [x] The client cannot set a price: a request naming its own `price` is
      rejected, and the stored line matches the price list as of that date.
- [x] Payments that do not sum to the total are refused (S1), and a split
      between two accounts that does sum is accepted (S7).
- [x] A USD-priced garment sold for UZS freezes that day's rate; a later
      correction to the rate row does not move the recorded revenue.
- [x] `cash_account_balances` equals a from-scratch replay of the ledger,
      verified by truncating and rebuilding.
- [x] A cash row cannot be edited or deleted through the API; a reversal writes
      a new row, and the same row cannot be reversed twice.
- [x] A cash account cannot go below zero.
- [x] A return puts the pieces back and takes the money out, and cannot return
      more than was sold.
- [x] The daily report's closing balance equals the account balance for that
      day, computed two different ways.
- [ ] With the production module absent, every screen in this phase works and
      no route, button or filter refers to it.

---

## 12. Open questions

| # | Question | Decide when |
|---|---|---|
| 1 | ~~**Discount shape.**~~ **Decided 2026-09-24: per line.** Every line carries its own `discount`; "10 % off everything" is the UI applying it to each line. An order-level discount can still arrive later as its own column | ~~before the sell screen is built~~ done |
| 2 | **An unpriced variant.** A garment with stock but no price row cannot be sold at all today. Refuse the sale, or let the seller type a price that also writes a price row? | first time it happens in the shop |
| 3 | **May a non-cash account go negative?** A till cannot, a bank account arguably can | when a bank account is actually used |
| 4 | **Counting the cash drawer.** Stock has a count document that writes the difference; money has no equivalent yet, so a till that is 50 000 short has nowhere to record it | after the first real discrepancy |
| 5 | **More than one shop.** Selling this system to other shops raises branches: one cash account per branch is enough at first, but stock is not — `warehouse_product_balances` is keyed by variant alone | before the second location, not before |
| 6 | **Notifications** (Telegram, in-app) were part of the original Phase 5 and are deferred with custom orders — nothing in a walk-in sale needs one | when there is something to notify about |

---

## 13. Build order

1. **Cash accounts and categories** — reference CRUD, no ledger yet. *(done)*
2. **The cash ledger** — manual IN/OUT, reversal, transfer, derived balances and
   the replay test. Usable on its own: the owner can already track money. *(done)*
3. **Customers** — reference CRUD. *(done)*
4. **Orders** — the five steps of §7, with the `SALE` document type added to the
   warehouse ledger. *(done)*
5. **Returns.** *(done — with the `RETURN` document type and S10–S11)*
6. **Screens** — cash first (it is usable without sales), then the sell screen.
7. **Daily report.** *(done — built before the screens, owner decision 2026-09-24)*

Steps 1–2 are worth shipping alone: a workshop that only records what comes in
and goes out already answers the question it cannot answer today.
