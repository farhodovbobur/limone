# Phase 2 — Catalog, Finished-Goods Warehouse & Price List

> **Status:** Design sealed 2026-08-17 — ready to build
> **Last updated:** 2026-08-17
> **Stack:** NestJS 11 · PostgreSQL 18 · TypeORM · Zod (`nestjs-zod`) · React 19 admin (`apps/admin`)
> **Related:** `../BUSINESS_PLAN.md` (§4.6–4.8, §8), `./PHASE_1_MATERIAL_WAREHOUSE.md` (ledger pattern), `./PHASE_0_FOUNDATION.md` (§6 authorization matrix)
> **Note:** This English document is canonical; `PHASE_2_FINISHED_GOODS_UZ.md` is a translation.

---

## 1. Goal

Know what garments exist, how many of each are in stock, what condition they are in, and what they sell for. The owner's decision of 2026-08-08 moved this ahead of Phase 1: the workshop needs its clothing counted and priced before it needs its fabric tracked.

Every later phase reads from what this phase creates — production (Phase 3) writes into this ledger, sales (Phase 5) reads stock and price from it.

---

## 2. Scope

**In scope**

- Product catalog: products, sizes, colors, variants (SKU = product + size + color)
- **Price list with history** — one selling price per variant, Money-typed (UZS/USD), append-only so past prices stay answerable
- Immutable `warehouse_product_movements` ledger: **IN / OUT / ADJUSTMENT**
- ~~Quality grades **A / BRAK**~~ — **deferred** (owner decision 2026-08-23, §11 #17). Stock is one number per variant until grades are asked for
- Weighted-average cost per variant, maintained in UZS and USD
- Opening-balance entry (how the first stock gets in before production exists)
- Stocktake → ADJUSTMENT
- Dashboard: stock count, stock value, low-stock list, recent movements

**Out of scope (non-goals)**

- Material warehouse (→ Phase 1) — only `ExchangeRate` is borrowed from it
- BOM / automatic cost from production (→ Phase 3); cost is entered by hand for now
- Purchase documents from suppliers (→ Phase 1 brings `Supplier`); goods enter via opening balance or, later, production
- Multiple price levels (wholesale/retail) — owner decision 2026-08-08: **one price**. Adding a second level later means a migration; accepted.
- **Discounts and below-cost selling** — these belong to the *transaction*, not the product. The price list answers "what does this garment cost?"; `order_lines` (Phase 5) answers "what did we actually charge?" (D15)
- A second markup kind, `MARGIN` (percentage of price rather than cost) — not requested yet (§11)
- Photos and multi-warehouse — revisit after real usage. *(Barcodes were originally listed here and then pulled into scope: designed and built 2026-08-20, see `docs/superpowers/specs/2026-08-18-barcode-architecture-design.md`.)*

---

## 3. Locked decisions applied here

| #   | Decision | Source |
|-----|----------|--------|
| D1  | Money pattern: every money value frozen as `{currency, amount, rate}` at write time; no retroactive revaluation | Business plan §4.7 |
| D2  | Costing = **weighted average**, maintained in parallel in UZS and USD — genuinely two facts, because no single rate connects them | §4.8 |
| D3  | Ledger is immutable; corrections are reversing entries, never edits | §4.6 |
| D4  | Stock may never go negative — an OUT larger than the current stock of that variant is rejected. *(While grades are deferred the grain is the variant; when they return it is (variant, grade) again)* | Phase 1 D5, same rule |
| D5  | Cost is entered **manually** in this phase, and every row records **where the cost came from** (`cost_source`) so Phase 3's computed costs never silently mix with estimates | owner decision 2026-08-08 |
| D6  | *(Deferred with grades — §11 #17.)* Stock is per **(variant, grade)**; cost is per **variant** — a BRAK garment consumed the same materials as an A garment, so it carries the same cost and only its price differs | this doc |
| D7  | Sizes and colors are **reference tables**, not free text — free text becomes "qora" / "Qora" / "чёрный" within a week | this doc |
| D8  | Catalog naming is `products` / `product_variants`, **not** `product_models`. `Model` is ORM vocabulary and collides in code (`ProductModelsService`, `model.modelId`); `products` matches the already-written `product_categories` and is the universal term every later integration speaks | owner decision 2026-08-17 |
| D9  | The warehouse references `product_variants.id` **only**, never `products.id`. Stock is physical — a shelf holds M/black, not "Ko'ylak-01" — and D4 is *unenforceable* at product level (10 in stock as 2×M + 8×L would approve an order for 5×M) | 2026-08-17 |
| D10 | Warehouse tables are prefixed `warehouse_product_*`. Here `product` is an **adjective** — *which* warehouse — not the FK target. Phase 1's material warehouse becomes `warehouse_material_*`, giving both a symmetric shape | owner decision 2026-08-17 |
| D11 | Ledger rows are **`movements`**, not `transactions`. Every service that writes one does so inside `dataSource.transaction()`, where the word already means something else | 2026-08-17 |
| D12 | Stock lives in its **own derived table**, and grade — when it returns — is a **row**, not a column. That is exactly what makes deferring it cheap: re-keying a derived table is a truncate-and-rebuild. Grade-as-column makes a third grade (2-sort, realistic in a garment shop) a migration touching every query; derived data on the catalog table cannot be truncate-and-rebuilt, which is what makes the §6 correctness guarantee provable rather than hoped-for | 2026-08-17 |
| D13 | The price list is **append-only with history**; `price` is the sole authority. `markup_fixed` / `markup_percent` are rebuildable caches, computed by the backend, and the append-only rule does not apply to them | owner decision 2026-08-17 |
| D14 | **No CHECK constraints and no generated columns.** All calculation and validation lives in the backend; the database stores facts, enforces structure (`NOT NULL`, FK, indexes) and nothing else. This matches the existing codebase, which contains neither | owner decision 2026-08-17 |
| D15 | The price list holds **list prices only**. Discounts, negotiated prices and clearance sales are properties of an order line, not of a garment | owner decision 2026-08-17 |
| D17 | A garment carries **one or two colours**, never more. The pair lives on the variant as `color_id` + `color2_id` (nullable), **not** as a combination row in `colors`. The names are ordinal, not hierarchical: the swatch is a full circle for one colour and an even 50/50 split for two, so neither colour is ever subordinate and no column may imply otherwise. Order still matters — it decides which half of the circle a colour takes, and `(black, white)` is therefore a different variant from `(white, black)`. This also makes "show me everything containing black" a plain `color_id = X OR color2_id = X`; a combination row would have hidden the black inside an opaque "Qora-Oq" entry | owner decision 2026-08-17 |
| D16 | Reference names are multilingual from day one. **`name`** is the unique key and the source the SKU is built from; **`translations jsonb`** holds every display name — **`uz` included**. The duplication of one short string is deliberate: it keeps all locales symmetric, so there is one sort expression, one form and no special case in any render path. `ReferenceService` defaults `translations.uz` to `name` on write, and the two may diverge afterwards because they do different jobs. A fourth language costs no migration | owner decision 2026-08-17 |
| D18 | **Brand is a reference table** (`brands`), not a text column, and `products.brand_id` is **nullable**. The workshop both sews its own garments and resells bought-in finished goods, so brand is a filter and a report dimension — and free text fragments into "Adidas" / "adidas" / "Addidas" within a week, which no filter can merge afterwards (D7, the same reasoning as sizes and colours). Nullable because own production is the default case: `NOT NULL` would force a placeholder row onto every garment we make ourselves. Brand does **not** feed the SKU — it would lengthen every code with a fact `product_id` already carries. It also carries **no `translations`**, which puts it outside `ReferenceService`: `BrandsService` is standalone, the same shape as `ProductsService` | owner decision 2026-08-21 |
| D19 | The warehouse tables **amend §5.3 in six places**, each because two sealed decisions could not both hold in the sealed shape: a movement stores both currency values (D2 says no rate connects them); `warehouse_product_costs` stores the total and derives the average (a stored average drifts from the posted sum without bound); `cost_source` gains `DERIVED`; `ref_type`/`ref_id` get a `warehouse_product_documents` table to point at; movements carry a business `date` while the ledger still orders by `id`; and `REGRADE` becomes a document type. Reasoning and measurements in `docs/superpowers/specs/2026-08-22-warehouse-implementation.md` | implementation 2026-08-22, needs owner review |

### Design review — 2026-08-17

The data model was reviewed end to end before any of it was built. What changed, and what was considered and rejected:

| Considered | Rejected because |
|------------|------------------|
| `product_models` / `styles` / `garments` as the parent name | `model` collides with ORM vocabulary; `styles` collides with CSS in a fullstack repo; `garments` locks the schema to clothing |
| Size/color as columns on the warehouse row, no `product_variants` table | Price, SKU, `min_stock` and activation all live at variant grain, so the variant table reappears as `price_list (product_id, size_id, color_id, …)` — the same table, later and worse. Also: a size×color combination could not be validated by any FK, and the matrix bulk-create and production order have nowhere to point |
| `current_stock_a` / `current_stock_brak` as columns on `product_variants` | Enum-as-column-name; a third grade becomes a migration; and the catalog table cannot be truncated, so the "cached = recomputed" guarantee is unprovable |
| A `MANUAL` markup kind, for market-set prices | Market pricing is expressible without it (`price` is typed directly), and clearance/loss-selling belongs to the order (D15) |
| `markup_type` + `markup_value` (tagged union) | The type only mattered for a bulk re-price suggestion, and markup turned out to be *policy* — current and mutable — not a fact worth freezing per row |
| `markup_percent` / `markup_fixed` as mutually exclusive nullable columns | Not what was wanted: both are always populated, as two views of one profit |
| `GENERATED ALWAYS AS … STORED` for the markup caches | Would make drift physically impossible, but puts calculation in the database (D14) and would be the codebase's first generated column |
| Frozen `uzs_value` / `usd_value` on every money row | Derivable from `{currency, amount, rate}`, all three of which are frozen. Contained by the single-conversion-helper rule (§4.7) |
| A composite FK tying the frozen rate to its `exchange_rates` row and date | Guards a *pointer* whose value has already been copied onto the row; the copy is the authority |
| `name_uz` / `name_ru` / `name_en` columns | A fourth language becomes a migration on every table, DTO and form. Worse, `UNIQUE` across three nullable columns admits duplicates silently: PostgreSQL NULLs never collide, so two half-translated rows both pass |
| A `*_translations` table per reference table | A JOIN on every dropdown read, multiplying on nested loads (product → variant → color) — and `ReferenceService<T>`, the cleanest class in the codebase, would need translation-aware CRUD |
| `uz` **absent** from the JSON, with `name` doubling as the Uzbek display value | Chosen first, then reversed by the owner the same day. It forced two different sort expressions — `ORDER BY name` for Uzbek but `COALESCE(translations->>'ru', name)` for Russian — and made one locale special in every render path and every form. Storing `uz` alongside RU/EN costs one duplicated short string per row and buys a uniform read, sort and form |
| Locale-first nesting, `{"ru":{"name":…}}` | Only `name` is translated today. Reshaping the JSON when `description` arrives is a *data* migration — no `ALTER TABLE` — over a few dozen rows |
| A two-tone combination as its own `colors` row (`hex` + `hex2`, e.g. "Qora-Oq") | Recommended first, then withdrawn the same day against a requirement it cannot meet: filtering by "black" must also return two-toned garments containing black, and a combination row hides its components behind one opaque id. Patching it — giving the combination row FKs back to its base colours — would put two species of row in one table, make the filter a three-way `OR`, and keep every problem the variant-level pair has |
| `locale` as the column name | A locale *is* `'ru'`; a map of names keyed by locale is not one. `translations` is the term every comparable system uses |
| `decimal.js` for money arithmetic | Measured first: over 200 incremental weighted-average recomputations, float diverged from exact decimal arithmetic by 1.9 × 10⁻⁹ so'm — identical after rounding to 2 dp. A 30-line `src/shared/money.ts` covers the real need (`numeric` arrives from PostgreSQL as a `string`). Revisit if a Phase 5 reconciliation test ever differs by a tiyin |

---

## 4. Borrowed from Phase 1

Only one table is needed early:

**`exchange_rates`** — `id`, `date` (unique), `rate`, `source` (`MANUAL` | `CBU`). One rate per date. Needed because prices and costs are Money-typed and must freeze a rate at write time.

The column is named `rate`, not `rate_uzs_per_usd`: the table name already says *exchange*, and `{currency, amount, rate}` is how the Money pattern is written in §4.7. The direction — **how many UZS one USD buys** — is documented on the entity and encoded once in `src/shared/money.ts`. Nothing else in the codebase may multiply or divide by a rate.

`Unit` is **not** needed: garments are counted in pieces. `Supplier` is not needed until goods can be purchased rather than produced.

---

## 5. Data model

Quantities are whole pieces: `integer`. Money follows §4.7.

### 5.1 Catalog — what exists

Three of the four reference tables share one shape: `name` + `translations` (D16). `brands` is the exception — see below.

**`product_categories`** — light grouping (ko'ylak, shim, kurtka…): `id`, `name`, `translations`, `is_active`. *Written.*

**`brands`** — who made the garment ("Adidas", "Zara"): `id`, `name`, `logo` (optional storage key — the file lives on disk, not in the row), `is_active`. **No `translations`**: a brand name is a proper noun and is written the same in every locale, so the column would hold a copy of `name` in three places and nothing else (D18). `products.brand_id` stays `NULL` for own production and is filled for bought-in goods. *Written.*

**`sizes`** — `id`, `name` ("S", "M", "46"), `translations`, `sort_order`, `is_active`. Ordered because "S, M, L, XL" must not sort alphabetically. `translations` is usually empty here — sizes are language-neutral — and that emptiness is cheaper than making `sizes` the one table every render path has to special-case. *Written.*

**`colors`** — `id`, `name` ("Qora"), `translations` (`{"ru":"Чёрный","en":"Black"}`), `hex` (optional, for a swatch in the UI), `is_active`. *Written.*

**How names work (D16).** Two columns with two jobs:

```
name          →  unique key · SKU source · never displayed
translations  →  every display name, uz included    {"uz":"Qora","ru":"Чёрный","en":"Black"}
```

`ReferenceService` defaults `translations.uz` to `name` on create, so the common case needs no extra typing. They are then free to diverge — `name = "Qora"` with `translations.uz = "Qora rang"` is legitimate, because one is a key and the other is a label. Renaming `name` alone does **not** rewrite the label; `uz` is only re-defaulted when translations are part of the same patch.

Resolution is one helper, `displayName(row, locale)` in `src/shared/i18n/locales.ts`, falling back requested → `uz` → `name`. `LOCALES` in the same file is the single list of shipped languages. The DTO's `.strict()` rejects an unknown locale key, which is the one guarantee a `jsonb` column cannot give on its own — D14 working as intended rather than a gap.

Two consequences worth planning for:

- **A `PATCH` replaces `translations` wholesale, it does not merge.** The API returns the full object and the form edits every locale at once, so replace is both simpler and what the UI actually means.
- **Sorting depends on the reader's language**, but with one expression for every locale:

  ```sql
  ORDER BY COALESCE(translations->>$locale, translations->>'uz')
  ```

  Reference tables are small and unpaginated, so the frontend sorts them. Paginated lists (`products`) must take a `?locale=` parameter, or a Russian-speaking user sees an apparently unsorted list.

**`products`**

| Column | Notes |
|--------|-------|
| `id`, `name`, `translations` | "Ko'ylak-01" + RU/EN (D16) |
| `code` (unique, optional) | article number, e.g. `KOY01` — feeds the SKU |
| `category_id` FK | |
| `brand_id` FK (optional) | who made it — `NULL` for own production (D18) |
| `notes` | |
| `is_active`, timestamps | deactivate, never delete |

**`product_variants`** — one row per sellable SKU

| Column | Notes |
|--------|-------|
| `id`, `product_id` FK, `size_id` FK | |
| `color_id` FK → `colors` | first colour, `NOT NULL` |
| `color2_id` FK → `colors` | second colour, `NULL` for a solid garment (D17) |
| — | **`UNIQUE NULLS NOT DISTINCT (product_id, size_id, color_id, color2_id)`**. `NULLS NOT DISTINCT` (PostgreSQL 15+) is load-bearing, not decoration: under an ordinary `UNIQUE`, two rows with the same first colour and a `NULL` second both insert cleanly, because NULLs never collide — verified against this project's PostgreSQL 18 |
| `sku` | auto-generated from `products.code` + `sizes.name` + slugified colour names → `KOY01-M-QORA`, or `KOY01-M-QORA-OQ` when two-toned; editable, unique. Built from `name`, never from a translation, so it is language-neutral and unaffected by later translation edits |
| `is_active`, timestamps | |

Neither price nor stock lives here. Both are separate concerns with their own history — see 5.2 and 5.3.

### 5.2 Price list — `product_prices`

Append-only. A price is never edited; a correction is a new row. The price in force on any date is the latest row whose `date` has arrived.

| Column | Notes |
|--------|-------|
| `id` | |
| `variant_id` FK | `ON DELETE RESTRICT` — a variant with price history cannot be deleted |
| `date` | from which day this price applies; **may be in the future** |
| `currency` | `UZS` \| `USD` |
| `price` | ★ **the sole authority** — what we sell it for, frozen |
| `rate` | UZS per USD, copied from `exchange_rates` at decision time. `NULL` when none had been entered yet: the price still stands, it simply cannot be read in the other currency |
| `cost` | what it cost us, in `currency`, as known on the day the price was decided. **Required** — a price is a decision about a margin, and a margin over an unknown cost is a guess (owner decision 2026-08-26) |
| `markup_fixed` | cache: `price − cost` |
| `markup_percent` | cache: `(price / cost − 1) × 100`, rounded to 2 dp |
| `note`, `created_by`, `created_at`, `updated_at` | `updated_at` moves **only** when the markup caches are recomputed — `price` and `cost` are frozen decisions. A row whose two stamps have drifted apart has had its description rebuilt, not its price changed |

**Column names vs the Money pattern.** §4.7 writes the pattern as
`{currency, amount, rate}`; this table spells the amount `price` and adds the
cost it was weighed against as `cost` (owner decision 2026-08-22). The pattern
is about the *triple* — one currency, one number, one frozen rate — not about
the literal word `amount`, and every table that carries money names its number
after what the number means there. A warehouse row will say `unit_cost` for the
same reason.

```sql
INDEX (variant_id, date DESC, id DESC)
```

Canonical read — this expression lives in exactly one query builder:

```sql
SELECT DISTINCT ON (variant_id) *
FROM product_prices
WHERE date <= (now() AT TIME ZONE 'Asia/Tashkent')::date
ORDER BY variant_id, date DESC, id DESC;
```

Asking for a past date is the same query with a different date. That is the whole history feature.

Three things that look like details and are not:

- **`id DESC` is load-bearing.** Two rows may share a `date` — that is how a same-day mistake gets corrected under append-only. Without the tiebreaker, `DISTINCT ON` returns an arbitrary one of them (verified against PostgreSQL 18: it returned the *older* row). There is deliberately **no** `UNIQUE (variant_id, date)`.
- **The server never decides what day it is** (owner decision 2026-08-25). `CURRENT_DATE` is UTC and `new Date()` is the server's clock; neither is the calendar the business keeps, and the gap shows up as documents filed a day early in the hours after midnight. So `date` is **required on every write and every as-of read** — the form sends it, because the form runs on the clock the business actually uses. The cost, accepted: a workstation with a wrong clock files documents on the wrong day, and nothing server-side can catch it.
- **`rate` is a copied number, not an FK.** Correcting an `exchange_rates` row next week must not revalue prices frozen last week. The copy makes that structurally impossible, which is also why `exchange_rates` does not need to become append-only.

**Markup semantics.** The form shows three live-linked fields — percent, fixed, price. Typing in any one recomputes the other two. Only `price` is frozen as a decision; the two markup columns are recomputed *descriptions* of it, kept so the price list can show "30 % markup = 26 500 so'm" without recomputing on every read. They are rebuildable from `cost` + `price`, so D3's immutability does not apply to them — a formula fix is a maintenance recompute, not an edit to history.

Percent is rounded, not truncated (`30.2857…% → 30.29`), and it is deliberately **not** reversible: recovering `price` from a 2-dp percent loses up to a few so'm. `price` is the only input to anything downstream.

**Both are required now, and one of them changed meaning.** `cost` was once optional, on the
grounds that a variant is priced at step 3 while stock arrives at step 4 — but a price set
without knowing the cost is a number nobody can defend, so the form asks for both. The rate
went the other way: it is copied when one exists and left `NULL` when none does, because a
missing exchange rate is a reason to postpone reading the price in dollars, not a reason to
refuse the price.

### 5.3 Warehouse — one fact, two derived tables

**`warehouse_product_documents`** — the paper a movement belongs to (D19). `id`, `number`
(`ISS-2026-000123`, from `document_counters`), `type` (`OPENING` | `ISSUE` | `REGRADE` |
`STOCKTAKE` | `REVERSAL`), `date`, `client_ref` (unique), `note`, `reverses_document_id`
(unique), `created_by`, `created_at`.

It exists because three separate needs all want one thing — an identity for "this
operation": undoing it, refusing a double submit, and having a number a human can say out
loud. Three workarounds cost more than one table. It is **warehouse-only**: a purchase or a
customer order has its own life — partially received, partially shipped, or cancelled with
no stock moving at all — so those get their own tables and this one will point at them
(`source_type` / `source_id`) when they exist.

**`warehouse_product_movements`** — ★ the only fact.

| Column | Notes |
|--------|-------|
| `id` | orders the ledger. A back-dated document still lands at the end, which is why `date` is never copied down here (A5) |
| `document_id` FK | when, why, who and which paper — stored once, on the document |
| `variant_id` FK | D9 — never `product_id` |
| `qty` | **signed**: onto the shelf positive, off it negative. Signed rather than paired with a direction column, because that makes the balance a plain `SUM(qty)` — which is what lets the derived table be thrown away and rebuilt, and the drift check be a single query |

Five columns, and every one of them answers part of "how many, of what, where". Everything
the earlier draft carried here — `date`, `type`, `created_by`, `created_at`, `note` — was a
copy of a document column, and `unit_cost` / `currency` / `rate` / `cost_source` were the
goods-receipt stage's business (decision 15). They return when it does.

**`warehouse_product_balances`** — derived. One row per variant → `qty`, `updated_at`.
`id` is a surrogate key; `variant_id` carries the uniqueness, which is what `ON CONFLICT`
matches on when a movement updates the balance.

~~**`warehouse_product_costs`**~~ — **removed** (decision 15). Cost lives in one place,
`product_prices.cost`, which is already dated and append-only; the warehouse asks the price
list what a piece cost rather than keeping a second answer. Stock value is
`qty x cost-in-force`, and a variant the price list cannot cost is reported as *unvalued*,
never as zero.

The ledger therefore counts **pieces** and nothing else: a movement is
`document_id`, `variant_id`, `qty` and its two stamps. There is no money on it at all — the
`unit_cost` / `currency` / `rate` triple went with the cost table (§11 #16), because a receipt
is the only thing that would have filled it in, and receipts are Phase 1. Weighted-average
costing returns with the goods-receipt stage.

```
   ┌─────────────────────┐                    ┌──────────────────┐
   │ movements           │  ─── SUM(qty) ───▶ │ balances         │
   │ IN · OUT · ADJUST   │                    │ droppable and    │
   │ immutable           │                    │ rebuildable      │
   └─────────────────────┘                    └──────────────────┘
          FACT                                      DERIVED
```

Grade is deferred entirely (§11 #17). When it returns it returns as a **row**, not a column
(D12): adding `2-SORT` is then an `INSERT`, and re-keying the derived balances to
`(variant_id, grade)` is a rebuild rather than a data migration.

Multi-warehouse is out of scope, but note the door it leaves open: adding `warehouse_id` to the balances key is a truncate-and-rebuild, not a data migration — because the table is derived.

~~**`stocktakes`** / **`stocktake_lines`**~~ — **removed** (owner decision 2026-08-23, §11 #18).
A count is not a session: the counter reports what is on the shelf and
`POST /warehouse-movements/count` computes each difference against the balance **at the instant
of writing**, inside the same transaction that takes the locks, and posts one `ADJUSTMENT`
document containing only the lines that disagreed. Lines that matched write nothing.

---

## 6. The invariant

Costing left the warehouse with `warehouse_product_costs` (decision 15). The ledger counts
pieces; what a piece is worth is `product_prices.cost` in force on the date being asked about.
The weighted average returns with the goods-receipt stage, which is where its inputs come from.

What is left in this section is one rule, and it is the reason the tables are shaped this way.
`warehouse_product_balances` must always equal a from-scratch replay of the ledger. Because
they are separate tables, that is **provable**, not hoped-for:

```sql
TRUNCATE warehouse_product_balances;
-- replay every movement in id order, then compare
```

`test/warehouse.e2e-spec.ts` asks exactly that after every count and every reversal. `drift()`
reports every disagreeing row **and every impossible one** — D14 removed the CHECK
constraints, so that query is the only thing left that asks whether a number could be true at
all — and `rebuild()` throws the derived table away and rebuilds it from `SUM(qty)`.

Both are test helpers, not production code. There was a `WarehouseRebuildService` behind a CLI
wrapper; the wrapper went first (owner decision 2026-08-23) and the service followed once
nothing could reach it. A repair tool nobody can run is not insurance, and the invariant it
guarded is asserted on every test run either way.


### 6.1 What cancels what

Two things can be taken back, at two levels, and they must not both happen to the same
pieces. This is the whole map:

```
                  ┌─────────────────────────────────────┐
                  │  OPN-2026-000002        a document  │
                  │  ┌───────────────────────────────┐  │
                  │  │  movement  S  +1              │  │
                  │  │  movement  M  +1   its lines  │  │
                  │  │  movement  L  +1              │  │
                  │  └───────────────────────────────┘  │
                  └─────────────────────────────────────┘
                        │                           │
       reverses_document_id                 corrects_movement_id
       on the DOCUMENT                      on the MOVEMENT
                        │                           │
                        ▼                           ▼
        ┌───────────────────────────┐   ┌───────────────────────────┐
        │  REV-2026-000001          │   │  ADJ-2026-000001          │
        │  type REVERSAL            │   │  type ADJUSTMENT          │
        │  negates EVERY line       │   │  negates ONE line         │
        │                           │   │  the rest still stand     │
        └───────────────────────────┘   └───────────────────────────┘
             UQ_document_reverses            UQ_movement_corrects
             once per document               once per movement
```

Both guards are **partial unique indexes** (`WHERE ... IS NOT NULL`), because every ordinary
row leaves the column null and a plain unique index would allow only one of those in the
table. The index is the real guard; the checks in `WarehouseProductService` only reach it
first when nobody else is writing, which is what turns a constraint violation into a sentence
a person can read.

**The pairs are exclusive**, and that is the part no single table can express:

| already done | then this is refused | because |
|---|---|---|
| document reversed | correcting any of its lines | those pieces are already out |
| one line corrected | reversing the document whole | that line would go out twice |
| line corrected | correcting it again | `UQ_movement_corrects` |
| document reversed | reversing it again | `UQ_document_reverses` |
| — | correcting a REVERSAL line | it is already a cancellation |
| — | correcting an ADJUSTMENT line | a correction is not itself correctable |

The last two are policy rather than arithmetic (owner decision 2026-09-05): both could be
made to work, and neither would leave a readable answer to "what was cancelled, and when".
Undoing a correction is a new ADJUSTMENT in the other direction — never an edit (D3).

**A count reaches the same table by a third door.** `POST /warehouse-movements/count` also
writes ADJUSTMENTs, but its quantities are `counted − current balance` computed inside the
lock, and its lines carry no `corrects_movement_id`: a count corrects the *shelf*, not a
particular line somebody typed.

---

## 7. How stock first appears

Production does not exist yet, and purchase documents belong to Phase 1. So this phase ships an **opening balance** entry:

- pick the variant, type the quantity that is on the shelf
- writes one `OPENING` document and one positive movement per line

This is the honest form of "we counted what was in the room on day one". The document type is
what keeps it separable: when Phase 3 lands, production posts its own type beside these, so a
report can still tell what was estimated on day one from what was computed afterwards.

---

## 8. API endpoints

```
GET    /product-categories            CRUD (admin)          ← written
GET    /brands                        CRUD (admin)          ← written
GET    /sizes                         CRUD (admin)          ← written
GET    /colors                        CRUD (admin)          ← written
GET    /exchange-rates                list / by date
POST   /exchange-rates                manual entry (CBU fetch: open question)

GET    /products                      list, filter by category/brand/active
POST   /products
PATCH  /products/:id
GET    /products/:id                  with variants
POST   /products/variants             product + variants + opening prices, one transaction  ← written

GET    /product-variants              list, filter by product/size/color/low-stock
POST   /product-variants              one or many: sizes × colour specs, existing skipped
PATCH  /product-variants/:id          sku, is_active
GET    /product-variants/:id          one variant with product, size and colours

GET    /product-prices                every active variant + the price in force  ← written
POST   /product-prices                new price row (the only way a price changes)  ← written
GET    /product-prices/variant/:id    full history for one variant  ← written

GET    /warehouse-balances                 what is left, per variant; ?inStock= hides empty shelves  ← written
GET    /warehouse-balances/:variantId      one variant                             ← written

GET    /warehouse-movements                history, ?variantId= &limit= &offset=   ← written
POST   /warehouse-movements/opening        opening balance (multi-line)            ← written
POST   /warehouse-movements/issue          stock leaving (multi-line)              ← written
POST   /warehouse-movements/count          counted quantities in, differences out  ← written
POST   /warehouse-movements/reversal       exact negation of a document            ← written
POST   /warehouse-movements/adjustment     one line taken back, document stands    ← written
```

Two resources, because two things are looked at: **balances** are read (the main screen) and
**movements** are written (and drilled into for history). Stock is never written directly —
it is `SUM(qty)` of what is posted to the ledger, so a `POST /warehouse-balances` would
either desynchronise the derived table or lie about what it does.

Stock lives here, not on `GET /product-variants/:id` as first sketched: the catalog must not
learn that a warehouse exists, and the screen composes the two calls instead.

There is no update and no delete endpoint for movements (D3), and none for prices either (D13) — a price changes by appending. Both absences are asserted by tests, not merely left unimplemented.

**Who may price.** Reading is wide — admin, superadmin, director, sales, warehouse keeper, workshop manager — because anyone who quotes a garment needs the number. Writing is narrow: admin, superadmin, director. *(owner decision 2026-08-21)*

`GET /product-prices` returns **every active variant**, unpriced ones carrying `null`, so "which garments still have no price?" is answerable without a second query. `?date=` moves the whole list to any past or future day; `?productId=` narrows it.

---

## 9. Frontend screens (`apps/admin`)

1. **Products list** — table: name, code, category, brand, variant count, active. Uses `ResponsiveTable`.
2. **Product create** (`/products/create`) — name, code, category, brand, the display names in every language, a note **and** the variant groups, in one form, sent as one transactional request (§11 #21). Variants are never created one at a time through a separate flow: a single variant is simply a group of one colour and one size. *Amended 2026-09-06: the flat size × colour matrix this used to carry is gone — a group carries its own sizes, so "S–XL in white but only M–L in navy" is expressible.*
3. **Product view and edit are two addresses** (owner decision 2026-09-06). `/products/:id` states the garment and lists its variants with nothing to type into; `/products/:id/edit` holds the form and one variant repeater — the groups the garment already has and the group being added are items of the same numbered list, the built ones marked as such and offering nothing to pick, because a variant's colour and size are its identity (D3). Opening a record used to open its form, which made looking one up and changing it the same gesture — and there is no undo on a catalogue. **Adding variants later** lives on the edit page: the same group editor, with combinations that already exist skipped.
4. **Price list** — variant table with the current price; a row opens the three-field markup editor (percent · fixed · price, live-linked). UZS/USD switcher. Shows both **markup** and **margin**, each labelled, because the two are routinely confused (30 % markup on 100 000 is a 23 % margin).
5. **Price history** — one variant's rows over time, with the cost basis beside each so margin erosion is visible.
6. **Variant card** — current stock and ledger history (paginated), composed from `/warehouse-balances/:variantId` and `/warehouse-movements?variantId=`.
7. **Opening balance** — multi-line form: variant, qty. `date` defaults to today and is part of the form (D19).
8. **Issue (OUT)** — multi-line, shows available stock inline.
9. **Count** — one form: every variant with its current balance and a box for what was counted. Submit posts only the differences. No wizard, no draft state (§11 #18).
10. **Reference CRUD** — categories, brands, sizes, colors, exchange rates.
11. **Warehouse dashboard** — total pieces, stock value, low-stock list, recent movements. *Built.* The threshold of §11 #9 turned out not to be needed: the block lists the **thinnest shelves in order** rather than everything below some number, which answers "what is running out" without anyone having to pick a line first. Stock value follows §11 #15 — `qty × cost-in-force`, a USD cost converted through the rate frozen that day — and the tile says how many variants went unvalued instead of letting a short total read as the whole one.

All eleven screens are built (screen 1 also carries the variant count, and
screen 4 shows markup and margin side by side and labelled). Three things are
still **open**, and none of them should be settled by whoever writes the code
next:

- **Screen 9 contradicts §11 #14.** This list asks the count form to show each
  variant's current balance; #14 argues that a counter who can see the expected
  number confirms it instead of counting. The form as built hides it. One of the
  two entries has to give — *owner decision pending*.
- **Screen 6 (variant card) is half-built.** The balances list links through to
  `/warehouse-movements?variantId=`, but no card shows a single variant's stock.
  `/warehouse-balances/:variantId` is no longer idle: since 2026-09-14 the issue
  form reads each line's shelf quantity from it — the one page of the balances
  list it used before held 200 rows, and a variant past them read as an empty
  shelf. Retiring the endpoint is therefore off the table; the card is still
  unbuilt.
- **The price list reads every active variant in one request** and searches in
  the browser. Correct today; past a few hundred variants it needs the
  `limit`/`offset` the warehouse endpoints already have.


---

## 10. Acceptance criteria (Definition of Done)

- [x] A variant's SKU is generated from product + size + color, is unique, and stays editable.
- [x] Creating a product with 4 sizes × 3 colors generates 12 variants in one action, skipping any that already exist; the `UNIQUE` constraint makes a duplicate impossible even if the generator is wrong.
- [x] A price entered in USD freezes that date's rate; a later correction to that `exchange_rates` row does **not** alter it.
- [x] A price cannot be set without a cost; a price set on a day with no exchange rate is accepted and stores `rate = NULL`.
- [x] A price dated in the future is invisible to "current price" until that date arrives — checked in Asia/Tashkent, not UTC.
- [x] Two prices on the same date resolve to the later-inserted row.
- [x] Asking for the price list "as of" a past date returns what was in force then.
- [x] Editing a price is impossible through the API; the history shows both the old and the new row.
- [ ] ~~Weighted average matches hand-computed values~~ — **deferred with the cost table** (decision 15); returns with the goods-receipt stage.
- [x] An issue larger than the current stock of a variant is rejected; stock never goes negative.
- [ ] ~~Stock is tracked separately for A and BRAK~~ — **deferred with grades** (§11 #17).
- [ ] ~~Every row that carries an entered cost carries a `cost_source`~~ — **removed with the money columns on movements** (§11 #16); a movement records pieces, and the price list records what they cost.
- [x] A count writes ADJUSTMENTs equal to counted − the **current** balance per variant, computed server-side inside the lock. A hand-typed difference, or one measured against a balance read hours earlier, would silently reverse whatever moved in between.
- [x] `warehouse_product_balances` equals a from-scratch ledger replay — verified by truncating them and rebuilding.
- [x] Role matrix enforced: warehouse keeper full access; workshop manager read-only (403 on writes); worker/sales 403 on writes.

---

## 11. Open questions (Phase 2)

| # | Question | Decide when |
|---|----------|-------------|
| 1 | CBU API details (endpoint, auth, fallback when unreachable) — shared with Phase 1. The realistic fallback is "freeze the most recent rate we have" | implementation |
| 2 | Does BRAK need its own selling price, or is it always negotiated per sale? Adding `grade` to `product_prices` later is cheap — the table is append-only, so old rows simply predate the column | after first real usage |
| 3 | Opening-balance correction policy — reversal document vs admin-only void | implementation (default: reversal) |
| 4 | When Phase 3 lands, do manual costs get recomputed from production, or stay as historical estimates? | Phase 3 design (default: stay) |
| 5 | A third markup kind, `MARGIN` — percentage of *price* rather than cost, which is what "rentabellik" means to an accountant. `cost / (1 − v/100)` | when the owner phrases a target as "keep 30 % of the price" rather than "add 30 % to the cost" |
| 6 | Price rounding step — should 113 750 be nudged to a round 114 000 automatically, or is the human's typed `price` always final? Currently: always final | after the price form is used on real garments |
| 7 | Does `products` need a translated `description` for the Phase 6 storefront? If yes, `translations` reshapes from `{"ru":"…"}` to `{"ru":{"name":"…","description":"…"}}` — a data migration over a few dozen rows, no `ALTER TABLE` | Phase 6 design |
| 8 | Bulk re-price ("fabric got more expensive, raise everything") — needs a *current* markup policy per variant or category, since the frozen per-row markup is a past description, not a present intention | when asked for, and after Phase 3 produces real costs |
| 9 | **Low-stock threshold.** `min_stock` was dropped from `product_variants` (owner decision 2026-08-20: not needed). ~~The dashboard's low-stock list therefore has no threshold to compare against~~ — **no longer blocking**: the dashboard built 2026-08-30 lists the thinnest shelves in order instead of everything under a line, so no threshold has to be chosen. It returns only if someone wants to be *alerted* rather than to look | when an alert is wanted, not before |
| 10 | **Media storage.** `brands.logo` is the first file reference in the project and there is no upload endpoint behind it yet. Decided: **S3-compatible object storage** behind one `StorageModule` interface, so the implementation can be swapped without touching callers. Undecided: **MinIO or RustFS** — and product photos (Phase 6) will use the same door | owner decision 2026-08-21: revisit at the **end of Phase 2**, it is its own topic |
| 11 | **Period closing** — may an ADJUSTMENT post into a month the owner has already reported on? Every ERP that skipped this rebuilt it later as a lock date | first month-end |
| 12 | **Reservations** for Phase 5 orders (`reserved_qty` beside the balance). Genuinely deferrable: adding a column to a *derived* table is a rebuild, not a data migration | Phase 5 design |
| 13 | **Lot / batch traceability.** The one item the rebuildable tables do **not** rescue — lot identity has to sit on the immutable movement at write time and cannot be reconstructed afterwards. One nullable column today; the whole history later | before the first fabric-traceability question |
| 14 | **Blind counting and recount-above-variance** for stocktakes — counters who can see `system_qty` tend to confirm it rather than count | after the first real stocktake |
| 15 | **`warehouse_product_costs` is dropped** (owner decision 2026-08-23). Cost accounting belongs to the goods-receipt stage, which this phase does not reach; right now the warehouse is being formed alongside products and prices, and cost must live in exactly one place. That place is **`product_prices.cost`** — already dated, already append-only, so "the cost in force on any day" is the same as-of read the price list uses. Stock value is `qty x cost-in-force`. Two things to expect on the dashboard: a variant whose price row has `cost = NULL` ("cost unknown", the normal state before stock exists) contributes nothing, and a variant with stock but no price row at all is not valued — so the total reads low until prices carry costs | goods-receipt phase brings the measured cost back |
| 16 | **Which money columns `warehouse_product_movements` keeps.** Follows directly from 15: `value_uzs`, `value_usd` and `cost_source` exist only to feed the average that has just been removed, and `unit_cost` / `currency` / `rate` are only worth keeping if a receipt should record what was paid without anything computing on it. The owner is reviewing the table before deciding | owner review, then one pass together with 15 |
| 17 | **Quality grade is deferred** (owner decision 2026-08-23). `warehouse_product_movements`, `warehouse_product_balances` and `stocktake_lines` lose their `grade` column, and `POST /warehouse-product/regrade` disappears with it — its only job was moving pieces between grades. Consequence, accepted: defective and sellable stock are one number, so "how many of these are BRAK" has no answer until grades come back. Cheap to reverse: `balances` is derived, so re-keying it to `(variant_id, grade)` is a rebuild, not a data migration (D12) — but every movement written in the meantime will have no grade to recover | when the workshop needs to separate BRAK |
| 18 | **The stocktake session is removed** (owner decision 2026-08-23, after a three-model council). A count needs no draft: `stocktakes` was the only mutable table in an append-only module, its review step had one participant — the counter, who is also the data-entry person — and its `system_qty` snapshot was never used in any computation. Replaced by `POST /warehouse-movements/count`. Two things are genuinely lost and neither matters yet: **durable partial progress** (a count spanning days or devices now lives on paper until submit) and **coverage** (a line that agreed writes no movement, so "we counted this and it was right" is indistinguishable from "nobody has ever looked"). Coverage can be restored later with one `jsonb` column on the document — no table. | brings it back: a second person in the warehouse, a count that really spans days, or an accountant asking for a сличительная ведомость |
| 19 | **`date` is always supplied by the caller** (owner decision 2026-08-25). No server-side default, on writes or on the price list's as-of read. The server has no calendar of its own: `CURRENT_DATE` is UTC, `new Date()` is the container's clock, and a `BUSINESS_TZ` constant is only right until the business moves — a price written at 23:00 Turkish time would have been filed on tomorrow's date while the constant still said Tashkent. The form knows the day; the server takes it | if a wrong workstation clock ever files a document on the wrong day |
| 20 | **Should `locales.test.ts` police *scope*, not just key parity?** The test proves every key exists in all three languages and interpolates the same values — it cannot see a key whose text is wrong for the places that use it. That gap shipped: `drawer.create` read `"Add user"` in English while five non-user drawers used it (found and fixed 2026-09-02, when the namespace was split into `form.*` / `account.*` / `users.drawer.*`). A cheap guard would assert that no string under a shared namespace names a module — no `user`, `product`, `colour`, `price` inside `form.*`. Open because the rule is a heuristic: it would have caught this one, and it will also fire on a legitimate shared string that happens to contain one of those words | next time a shared label turns out to be module-specific |
| 21 | **The new-product form writes through one transactional endpoint** (owner decision 2026-09-02, against the recommendation). `POST /products/variants` takes the garment, its variant groups and their opening prices in one body and writes them in a single transaction; validation — name and code free, category, brand, sizes and colours present, every price naming a variant the groups build — runs *before* the transaction opens. Consequence, stated once and accepted: a rejected price discards variants that were otherwise fine, where the three separate endpoints would have kept them. The three endpoints stay: this one is the form's door, not a replacement, and it reuses their validation, SKU and markup code rather than copying it. Two things it does **not** have: an idempotency key (a retry after a timed-out but successful call answers 409 on the unique name, which is safe but reads as a failure), and any way to resume — the form starts over  **Amended 2026-09-06:** it is now the only door. `/products/create` runs the same form and the same request, so `POST /products` is left to the seed and to tests, and the flat size-by-colour matrix that page used to carry is gone — one variant editor in the app, groups everywhere. Consequence, accepted: `groups` is `min(1)`, so a garment can no longer be filed with no variant at all; the two screens that create one both refuse to send until at least one exists. | if a slow connection ever produces a phantom 409, `clientRef` is the fix |
| 22 | **One line may be taken back without cancelling its document** (owner decision 2026-09-05). `POST /warehouse-movements/adjustment` names a movement, never a quantity — the server negates exactly what that line holds, so a typo cannot turn a correction into a different one. It writes an ADJUSTMENT, not a REVERSAL: the receipt still happened. The two are **exclusive** — a document whose line was corrected cannot be reversed whole, and a reversed document's lines cannot be corrected, because either pair would subtract the same pieces twice. Guarded by `UQ_movement_corrects`, a partial unique index mirroring `UQ_document_reverses`. A correction is itself neither correctable nor reversible, so the story of what was cancelled when stays readable. **The movements screen offers only the line correction** (owner decision 2026-09-05, after the two sat a pixel apart and the destructive one was the easy mis-click): reversing a whole document is still an endpoint with its guards and tests, but nothing in the UI reaches it, and a whole receipt is undone by correcting each of its lines | if a correction ever needs undoing, it is a new ADJUSTMENT in the other direction, not an edit |
| 23 | **Two things assume a single API instance**, and both are correct today because `docker-compose.yml` runs one. `ThrottlerModule.forRoot()` keeps its counters in process memory, so a second instance would give a brute-force attempt twice the attempts — each container counts to five on its own. `ScheduleModule.forRoot()` runs crons in process, so every job would run once per instance; the exchange-rate fetch would write the same row twice. Redis fixes both — a shared throttler store and a lock the cron takes before it runs — but adding it now buys nothing and costs a container, a failure mode and a thing to monitor. Note what Redis is **not** needed for here: sessions live in `refresh_tokens` on purpose (they must survive a restart and be revocable), and a read cache in front of the balances would be derived data nobody can prove, which is the one thing §6 exists to prevent | the day a second API instance is deployed — not before |
| 24 | **A typed configuration layer, the Laravel `config/` analogue** (owner decision 2026-09-06: after Phase 2, before Phase 3 begins). `ConfigModule.forRoot({ isGlobal: true })` is wired but carries no schema, so `.env` is read by string key wherever it is needed and nothing checks it: `APP_TIMEZONE` has been in `.env` since Phase 0 and is read in **zero** places. The shape to build is `src/config/{app,database,auth}.config.ts`, validated with zod at boot so a missing or malformed variable stops the server instead of surfacing as a runtime `undefined`. What must **not** move there: the locale set. `LOCALES` and `DEFAULT_LOCALE` are imported by the browser through `@contract`, so an env-driven value would leave the two sides unable to agree — the exact drift that alias exists to prevent. **Built 2026-09-18.** `config/env.schema.ts` holds one Zod schema and is the only file that reads `process.env`; `app` and `auth` are namespaced `registerAs` slices injected as `ConfigType<...>`, while the TypeORM wiring in `app.module.ts` keeps the form the NestJS documentation shows (owner decision 2026-09-18) — honest there because `ConfigService` answers from the validated environment before `process.env`, so `config.get<number>('DB_PORT')` is a real number, which it was not before this layer existed. `database.config.ts` is a plain `databaseOptions()` for the TypeORM CLI and holds the container check that decides `localhost` against the compose service name. Owner decisions taken with it: `APP_TIMEZONE` stays and now feeds the cleanup cron, which had `'Asia/Tashkent'` written into the decorator; `DB_CONNECTION` stays and now feeds TypeORM's `type` as a `z.literal('postgres')`, so another driver fails at boot rather than mid-query; secrets are checked for presence only, not strength — a short or leftover `change-me` secret still boots. The compose-only variables (`PGADMIN_*`, `NGINX_PORT`, `ADMIN_PORT`, `API_PORT`) are deliberately outside the schema: the API never reads them, and requiring them would stop a deploy that runs no pgAdmin | **done** |

---

## 12. Build order

Each step is usable on its own; the ledger step is the one that is expensive to get wrong.

1. **Reference data** — categories, sizes, colors, **brands** + exchange rates *(done — migrated, seeded, tested; screens at `/categories`, `/brands`, `/sizes`, `/colors`, `/exchange-rates`)*
2. **Catalog** — `products`, `product_variants`, SKU generation, matrix bulk-create, **barcodes** *(done — `/products` and `/products/:id`, the size × colour matrix on the same screen)*
3. **Price list** — `product_prices`, as-of-date reads, history view *(done — `/prices`, with the markup calculator and per-variant history)*
4. **Ledger + opening balance** — `warehouse_product_movements` + documents + `warehouse_product_balances`, invariant check *(done — `1787491089000-CreateDocumentCountersTable` + `1787491089215-CreateWarehouseProductTables`; screens `/warehouse` and `/warehouse/opening`)*
5. **Issue (OUT)** — negative-stock guard, proven under concurrency *(done — `/warehouse/issue`, which warns against the balance before the API refuses)*
6. **Count** — counted quantities in, differences out, one ADJUSTMENT *(done — `/warehouse/count`; no session, §11 #18)*
7. **Dashboard** — counts, value, low stock, recent movements *(done — the home page composes `/warehouse-balances` with `/product-prices`; there is still no summary endpoint, removed as premature by owner decision 2026-08-24, and none turned out to be needed)*

Steps 1–3 make the price list usable, which is the owner's stated priority. Step 4 is where the design has to be right.

All seven steps now have both a backend and the `apps/admin` screens of §9, built 2026-08-27–30. **Phase 2 is feature-complete.**

**The admin validates with the API's own files.** `apps/admin/vite.config.mts` aliases `@contract` at this repo's `src/`, so the browser imports what the server enforces rather than a copy of it: every `*-fields.schema.ts`, plus `displayName`, `computeMarkup`, `round2` and `DocumentType`. A limit widened on the server widens in the form on the next reload, and the markup a price screen shows is the number the API will store. Only *field* rules are shared — object schemas are not, because a form carries `''` where the wire carries `null`. `apps/admin/src/shared/contract.test.ts` fails if the alias breaks.
