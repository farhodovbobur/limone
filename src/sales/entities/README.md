# Sales entities

What every column of the sales tables is for. The entity files next to this one
are the source of truth — when a column changes there, change it here in the
same commit.

## `customers` — who bought

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `5` |
| `name` | the buyer's name. **Not unique** — two customers called Dilnoza are normal | `Dilnoza` |
| `phone` | how a person is identified. Optional, **unique**, always stored in one international shape (E.164) however it was typed | `+998901234567` |
| `note` | the seller's note about the buyer | `M o'lchamni yoqtiradi` |
| `is_active` | `false` hides the customer from lists; the history stays | `true` |
| `created_at` / `updated_at` | when the row was written | — |

A walk-in buyer needs no row here at all. Storefront sign-in will live in a
separate `customer_accounts` table (Phase 6), never in these columns.

## `orders` — the receipt header

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `17` |
| `number` | the receipt number people see and say on the phone. Unique, from its own yearly counter | `SALE-2026-000017` |
| `type` | `READY_MADE` — sold from stock. `CUSTOM` is reserved for the optional tailoring module (Phase 3) | `READY_MADE` |
| `channel` | where it was sold: `SHOP` — the till, `ADMIN` — the panel. `ONLINE` arrives with the storefront | `SHOP` |
| `status` | `NEW → CONFIRMED → FULFILLED`, or `CANCELLED`. A shop sale is `FULFILLED` on the spot | `FULFILLED` |
| `date` | the business day of the sale, sent by the client — the server keeps no calendar of its own | `2026-09-29` |
| `customer_id` | who bought. Empty for a walk-in buyer | `5` or empty |
| `currency` | the currency the money was taken in — the currency of the accounts that were paid | `UZS` |
| `rate` | the day's exchange rate, frozen when a price had to be converted or the order is not in UZS. Empty otherwise | `12650.00` or empty |
| `document_id` | the warehouse document that took the pieces off the shelf. Empty while nothing has moved | points at `SAL-2026-000017` |
| `client_ref` | a key the client generates once per sale. Sent twice, the same request returns the first order instead of selling twice. Unique | `a1b2c3…` |
| `note` | free text | `sovg'a qilib o'rab berildi` |
| `created_by` | the seller who made the sale | `3` |
| `created_at` / `updated_at` | when the row was written | — |

Two things are deliberately **not** in this table:

- **The total.** It is `SUM(order_items.total)` — lines never change after a
  sale, so a stored copy could only disagree with them. The API still answers
  with a `total` on every order, computed rather than kept.
- **The payments.** They are rows of the cash ledger, `cash_transactions` with
  `ref_type = ORDER` and `ref_id = orders.id`. The money on the receipt and the
  money in the daily report are then the same rows.

## `order_items` — the receipt lines

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `41` |
| `order_id` | the receipt this line belongs to. Indexed; deleting the order deletes its lines | `17` |
| `variant_id` | which garment — model, size and colour | `Ko'ylak · M · Qora` |
| `qty` | how many pieces, more than zero | `2` |
| `price` | one piece, read from the price list as of the order date. The client can never send it — a cheaper sale is a `discount` | `100000.00` |
| `discount` | money taken off this line — at least 0, at most `price × qty` | `15000.00` |
| `total` | `price × qty − discount` | `185000.00` |
| `created_at` / `updated_at` | when the row was written | — |

One word keeps one meaning across the whole database: `price` is always one
piece at the selling price, as in `product_prices.price`. `cost` means *tannarx*
everywhere, which is why this table has none — when a profit report needs the
cost in force at the sale, it arrives under that name.

## `order_returns` — goods taken back from one sale

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `3` |
| `number` | the return's number people see. Unique, from its own yearly counter | `RETURN-2026-000003` |
| `order_id` | the sale being taken back. One sale may be returned in several parts | `17` |
| `date` | the business day of the return — never before the sale | `2026-09-30` |
| `document_id` | the warehouse `RETURN` document that put the pieces back on the shelf | points at `RET-2026-000003` |
| `client_ref` | a key the client generates once per return. Sent twice, the same request returns the first return instead of refunding twice. Unique | `f7e8d9…` |
| `note` | free text | `rangi to'g'ri kelmadi` |
| `created_by` | who took the goods back | `3` |
| `created_at` / `updated_at` | when the row was written | — |

The return's total is not stored either: it is `SUM(order_return_items.total)`.
The money that went back is in `cash_transactions` with `ref_type = ORDER_RETURN`
and `ref_id = order_returns.id`.

## `order_return_items` — the lines taken back

| Column | Purpose | Example |
|---|---|---|
| `id` | internal key | `8` |
| `order_return_id` | the return this line belongs to. Indexed; deleting the return deletes its lines | `3` |
| `order_item_id` | the sold line being taken back. Indexed | `41` |
| `qty` | how many pieces come back. With earlier returns of the same line, never more than were sold | `1` |
| `total` | the money given back for these pieces — what was paid for them, never typed by the seller | `92500.00` |
| `created_at` / `updated_at` | when the row was written | — |

A refund is the line's `total` shared across its pieces. The return that closes
a line gives back exactly what is left of it, so a fully returned line refunds
to the tiyin what it took: three shirts sold for 290 000 come back as
96 666.67, 96 666.67 and 96 666.66.

## One sale, four tables

Two shirts, 15 000 off, paid 100 000 in cash and 85 000 by card:

| Table | What is written |
|---|---|
| `orders` | one row: `SALE-2026-000017` |
| `order_items` | one row: `2 × 100 000 − 15 000 = 185 000` |
| `warehouse_product_movements` | the shirt's stock: **−2** |
| `cash_transactions` | two rows: cash **+100 000**, card **+85 000** |

All four are written in one database transaction: if any of them fails — the
shelf is too thin, the payments do not add up — none of them is kept.

## One return, three tables

One of those two shirts comes back, refunded in cash:

| Table | What is written |
|---|---|
| `order_returns` + `order_return_items` | one return, one line: `1` piece, `92 500` |
| `warehouse_product_movements` | the shirt's stock: **+1** |
| `cash_transactions` | one row: cash **−92 500**, `ref_type = ORDER_RETURN` |

The sale itself is never edited. Its stock document cannot be undone from the
warehouse either — a sale is taken back only through a return.
