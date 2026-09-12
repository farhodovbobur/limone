# Warehouse (finished goods) — implementation spec

**Status:** implemented and reviewed 2026-08-22 · backend only · Phase 2 build-order steps 4–7
**Sealed design:** `docs/PHASE_2_FINISHED_GOODS.md` §5.3, §6, §7, §8, §10 and D1–D18.
**This file** records what that document left to implementation, and the six places where
implementation found the sealed shape unable to hold the sealed decisions.

Two independent reviews fed this plan: a survey of how ERPNext, Odoo, Tryton, Saleor and
Medusa actually implement stock ledgers, and an adversarial gap review against this
repository's own conventions. Where a claim below is marked *measured*, it was measured on
this project's PostgreSQL 18 in a throwaway database.

---

## Part 1 — Amendments to the sealed design

These change §5.3. Each exists because two sealed decisions could not both be true in the
sealed shape. **They need the owner's eye.** Nothing here reopens a decision; each one
carries a locked decision that the old shape broke.

### A1 — A movement stores **both** currency values, not one Money triple

§5.3 gives a movement one `unit_cost` "Money per piece". D2 says the UZS and USD averages
are two facts *"because no single rate connects them"*. Therefore an OUT — valued at those
averages — has two values that no rate connects, and one `{currency, amount, rate}` triple
cannot express it. Writing `{UZS, avg_uzs, today's rate}` makes `toUsd()` return
`avg_uzs / today_rate`, which is **not** `avg_usd`; the row would answer "how much in
dollars?" wrongly, which is the one thing the Money pattern exists to get right.

```
unit_cost, currency, rate   the decision a human made      NOT NULL on IN, NULL otherwise
value_uzs, value_usd        what this row actually moved   NOT NULL, signed, every row
```

The 2026-08-17 review rejected frozen `uzs_value`/`usd_value` on money rows as *derivable*.
That rejection does not reach here: D2 states in as many words that these two are **not**
derivable from each other.

### A2 — `warehouse_product_costs` stores the **total**, and derives the average

§5.3 stores `avg_cost_uzs` / `avg_cost_usd`. Storing an average makes reported stock value
(`qty × avg`) drift away from the sum of what the ledger actually posted, without bound.
*Measured*, exact rational arithmetic, drift in reported UZS value:

| movements | stored avg, 2 dp | stored avg, 6 dp | stored total |
|---|---|---|---|
| 100 | 1.93 | 0.05 | **0** |
| 1 600 | 1 080.02 | 0.25 | **0** |
| 25 600 | 15 655.98 | 0.71 | **0** |

The point is not "more decimals". It is *which identity is exact*: store the total and
`reported_value ≡ Σ(posted values)` holds **by construction, forever**. This is what
ERPNext does (`stock_value` is the authority; `valuation_rate` is re-derived from it).

```
qty_total        integer        the pieces               (kept, §5.3)
total_value_uzs  numeric(20,2)  ★ authority
total_value_usd  numeric(20,4)  ★ authority
avg_cost_uzs     numeric(20,6)  cache = total / qty      (kept, §5.3, demoted)
avg_cost_usd     numeric(20,6)  cache = total / qty
```

UZS totals stay at scale 2 deliberately: `money.ts` converts through a JS `number`, and
`Number.MAX_SAFE_INTEGER` is exact only to 9.0 × 10¹³ at scale 2 — about $7 bn of stock.
At scale 6 that ceiling falls to $715 000, which this workshop would reach.

**The gift this brings.** With signed `qty`, `value_uzs`, `value_usd` on every movement,
both derived tables become pure `SUM()` aggregates of the ledger. §6's guarantee stops
being "replay and hope the two implementations agree" and becomes one `GROUP BY` compared
against two tables — *measured at 81 ms over a 2 000 000-row ledger*. There is no second
implementation to drift.

### A3 — `cost_source` gains `DERIVED`

D5 requires every row to record where its cost came from; AC 12 requires every row to carry
a `cost_source`. An OUT's cost was not entered by anyone — it came from the running total.
Calling that `MANUAL` is the exact lie D5 exists to prevent, because Phase 3 must be able to
separate estimates from computed costs.

`MANUAL | PURCHASE | PRODUCTION | DERIVED`. Opening balances stay `MANUAL` (AC 12).

### A4 — Documents: `ref_type` / `ref_id` get a table to point at

§5.3 gives movements `ref_type` and `ref_id` but no table on the other end, so the five
lines of one issue would be five unrelated rows forever, a correction would have no handle,
and a double-submitted form would have nothing to collide with.

`warehouse_product_documents` — `id`, `number` (unique, `ISS-2026-000123`), `type`, `date`,
`client_ref` (unique, nullable), `note`, `created_by`, `created_at`. `ref_id` becomes
`document_id`, `NOT NULL`, `RESTRICT`.

`client_ref` is the whole idempotency story: the form generates a UUID when it **opens**,
sends it, and a resubmit collides on the unique index and returns the document that already
exists instead of a second one. This is the small version of the `Idempotency-Key` pattern,
sized for one workshop rather than for Stripe.

### A5 — Movements carry a business `date`; the ledger still orders by `id`

An opening balance is "what was in the room on day one", typed a week later, and its rate
must be that day's rate. So a movement needs a `date`, exactly like `product_prices.date`.

But **`date` never reorders the ledger.** Averages are computed in insertion order and the
rebuild aggregates in `id` order; a back-dated row blends into the average as of *now*, and
no historical average is ever recomputed. This is the deliberate cheap half of the trade:
ERPNext's back-dating support is an async repost engine with queued jobs, resume indexes
and a documented history of deadlocks; Odoo 19 rewrote valuation as replay-from-checkpoint
to survive it. A workshop this size corrects a mistake with a reversal dated today, which
D3 already requires.

### A6 — `REGRADE` is a verb the vocabulary was missing

A garment found defective moves A → BRAK: same variant, same value, no quantity created or
destroyed. Without the word, it is two unrelated ADJUSTMENT rows and "why did 12 pieces
become BRAK on 3 March" is unanswerable. One document type and one service method today;
unreconstructable history if added later. This is a sewing workshop — it happens weekly.

---

## Part 2 — Implementation decisions

### W1 — One writer, one transaction, the batch is the unit

Every movement — opening, issue, regrade, reversal, stocktake adjustment — is written by
`WarehouseLedgerService.post(document, lines)`. Nothing else inserts into the ledger or
touches the derived tables. D4's guard, §6's average and D3's immutability are one
invariant, and an invariant with two enforcement sites has none.

The **document** is the transaction. A five-line issue that fails on line four writes
nothing. Inside one transaction, every read goes through that transaction's
`EntityManager` — never a repository, which would take a second pool connection while
holding the first and deadlock the pool.

Lines are folded per `(variant, grade)` before the guard runs, so two lines of 6 against a
balance of 10 are refused as 12 > 10 rather than passing one at a time.

### W2 — `pg_advisory_xact_lock`, sorted, at READ COMMITTED

*Measured on this database*, two concurrent OUTs of 6 against a balance of 10, each passing
an application-level check:

```
no lock          both issued        final qty = -2   *** negative stock ***
FOR UPDATE       one refused        final qty =  4   ok
advisory lock    one refused        final qty =  4   ok
```

D14 removed the CHECK-constraint backstop, so the lock discipline **is** the guarantee.

`SELECT FOR UPDATE` cannot be the answer: the first movement for a variant is exactly the
case where no derived row exists, and `FOR UPDATE` on a row that does not exist locks
nothing. *Measured*, two concurrent first-receipts: naive read-then-write → `23505`;
advisory lock → correct.

Three rules, each with a measured failure behind it:

1. **Namespace 4242, key `variant_id`.** `SERIAL` is `int4`, so the two-argument form takes
   the id directly with no hashing.
2. **Sorted ascending, all locks taken before the first read.** *Measured*: lines locked
   `(1,2)` against `(2,1)` → `40P01 deadlock detected`; sorted → both succeed. A deadlock
   surfaces as a 500 and only under load.
3. **READ COMMITTED, never higher.** *Measured*: the same advisory lock under REPEATABLE
   READ still fails with `23505`, because the second transaction's snapshot predates the
   first's INSERT. Mixing advisory locks with RR gives serialization *and* aborts.

This is also what makes A2's `id`-order aggregation valid: `SERIAL` values are allocated
before commit, so id order equals commit order **only because** the lock serialises writers
per variant. Remove the lock and the rebuild silently disagrees with the live path.

Every write path retries once on `40001` / `40P01`.

### W3 — The costing step is a pure function

AC 9 says the weighted average must be *"unit-tested"*. So the arithmetic lives in
`src/warehouse/costing.ts`, beside `markup.ts` and `money.ts`, and the transactional
service is a shell around it.

```
receipt(state, qty, unitValueUzs, unitValueUsd) -> state
issue(state, qty)                               -> { state, valueUzs, valueUsd }
```

Two rules that mature systems converge on independently, both implemented here:

- **Proportional issue, never a rounded unit rate.** `value = round(total × out_qty / qty)`,
  not `out_qty × round(total / qty)`. The first form leaves 0.01 behind when stock hits
  zero, and the next receipt inherits a poisoned average; the second is self-clearing
  because the last issue takes `total × qty/qty`. A `qty_total === 0 → total := 0` sweep
  sits on top of it anyway, which is literally ERPNext's `if not qty_after_transaction`.
- **A receipt onto zero stock resets, it does not blend.** Odoo 19, ERPNext and Tryton all
  do this. Odoo ≤ 18 does not, and that is open bug #187169.

### W4 — ADJUSTMENT moves quantity, never the average

§6 values OUT and ADJUSTMENT at the current average, so a stocktake surplus is not a
purchase: `qty_total` changes, the average does not. Only an IN carries a new cost.

Consequence, deliberate: a positive adjustment on a variant with **no cost record** is
refused, naming the variant. Valuing found stock at zero puts free inventory on the balance
sheet; `value_uzs`/`value_usd` are `NOT NULL` so that lie has nowhere to live. The fix is an
opening balance for that variant first, and the stocktake reports *every* such variant at
once rather than failing on the first.

### W5 — Stocktake: snapshot for the eye, current balance for the arithmetic

`system_qty` freezes when the document opens, because counting takes hours and comparing
this morning's count against tonight's balance would report real movements as miscounts.

But the ADJUSTMENT is computed at completion against the **current** balance
(`counted − current`), not against the snapshot. Writing `counted − snapshot` silently
reverses every movement that happened during the count — the mistake Odoo's manual warns
about with a confirmation dialog. The snapshot stays on the line, shown next to the count,
so the reviewer can see that the window moved.

Line lifecycle:

- `POST /stocktakes` creates one line per existing `(variant, grade)` balance row — "what
  the system thinks is here".
- `PATCH /stocktakes/:id/lines` fills counts **and may add a line** with `system_qty = 0`,
  for stock found that the system does not know about. Without this a stocktake cannot do
  the one thing a stocktake is for.
- `counted_qty` is nullable and a `NULL` line is **skipped**, not treated as zero. Blank
  means "not counted"; `0` means "there are none". Conflating them writes off the warehouse.
- Completion validates every line first — negative results and uncosted surpluses together
  — and returns one 409 listing all of them. It runs in one transaction, guarded by
  `status = IN_PROGRESS` under `FOR UPDATE`, so a double submit cannot write twice.
- `difference` is never stored (D14); it is computed at read time.

### W6 — Rebuild is re-aggregation, and drift detection is one query

Because A2 made both derived tables pure sums of frozen facts:

```sql
SELECT variant_id, grade, SUM(qty)::int                       -- balances
SELECT variant_id, SUM(qty)::int, SUM(value_uzs), SUM(value_usd)  -- costs
```

`WarehouseRebuildService.check()` reports every disagreeing row; `rewrite()` rebuilds from
the aggregate. Both are called from the e2e suite; there is no CLI wrapper. `--write` takes
`LOCK TABLE warehouse_product_movements IN SHARE MODE` first, so no movement lands
mid-rewrite, and it refuses to run without the flag: a rebuild that silently "fixes" a
discrepancy destroys the evidence of the bug that caused it.

`--check` also verifies `qty_total = SUM(balances.qty)` per variant, since §6 reads
`SUM(balances.qty)` while `costs.qty_total` is a cache of the same number.

### W7 — Document numbers come from a counters table

```sql
INSERT INTO document_counters AS c (scope, current) VALUES ('ISS-2026', 1)
  ON CONFLICT (scope) DO UPDATE SET current = c.current + 1 RETURNING c.current;
```

Not a `SEQUENCE`: `nextval` is never rolled back, so numbers gap, and a per-year reset needs
extra machinery anyway. Not `SELECT … FOR UPDATE`: on the **first document of a new year**
the row does not exist, `FOR UPDATE` locks nothing, and two writers both INSERT and one
aborts on a duplicate key — which is a real, named bug in ERPNext's `getseries()`. Taken as
late as possible in the transaction, because the row lock is held until COMMIT.

### W8 — No invented low-stock threshold

Q9 in the phase doc assigns the low-stock threshold to the owner at this step. He is not
here, and the work was delegated, so the dashboard ships the one list that invents nothing —
**balance rows that have reached zero**, i.e. stock that ran out. Never-stocked variants are
a catalog question and stay out. `?lowStockBelow=N` widens it per request.

Recorded as still open, with this as the interim answer, not as the decision.

### W9 — Warehouse reads its own stock; catalog stays unaware

§8 sketches stock on `GET /product-variants/:id`. Implemented as
`GET /warehouse-product/stock/:variantId` instead, so `CatalogModule` gains no dependency on
the warehouse. `WarehouseModule` registers `ProductVariant` via `TypeOrmModule.forFeature`
exactly as `PricingModule` does — an entity import, not a module import.

### W10 — Corrections are reversals (phase doc Q3, default taken)

`POST /warehouse-product/reverse/:documentId` writes a `REVERSAL` document whose lines are
the exact negation of the original's, each carrying `reverses_id`. No edit, no delete, D3
intact. A document that has already been reversed cannot be reversed twice.

---

## Part 3 — Schema

```
warehouse_product_documents
  id · number varchar(30) UNIQUE · type varchar(10) · date date
  client_ref varchar(64) UNIQUE NULL · note text NULL
  created_by → users · created_at                      no updated_at

warehouse_product_movements                            ★ the only fact, immutable
  id · document_id → documents RESTRICT · variant_id → product_variants RESTRICT
  date date · type varchar(10) · grade varchar(10)
  qty integer                          signed: IN > 0, OUT < 0, ADJUSTMENT either
  unit_cost numeric(14,2) NULL · currency varchar(3) NULL · rate numeric(14,2) NULL
  value_uzs numeric(20,2) · value_usd numeric(20,4)    signed, NOT NULL
  cost_source varchar(10) · reverses_id → movements NULL
  note text NULL · created_by → users · created_at     no updated_at
  INDEX (variant_id, id) · INDEX (document_id) · INDEX (date)

warehouse_product_balances            PK (variant_id, grade)
  qty integer · updated_at DEFAULT now()

warehouse_product_costs               PK (variant_id)
  qty_total integer
  total_value_uzs numeric(20,2) · total_value_usd numeric(20,4)      ★ authority
  avg_cost_uzs numeric(20,6) · avg_cost_usd numeric(20,6)            cache
  updated_at DEFAULT now()

stocktakes
  id · number varchar(30) UNIQUE · date date · status varchar(15)
  created_by → users · completed_at NULL · created_at · updated_at

stocktake_lines
  id · stocktake_id → stocktakes CASCADE · variant_id → product_variants RESTRICT
  grade varchar(10) · system_qty integer · counted_qty integer NULL
  created_at · updated_at
  UNIQUE (stocktake_id, variant_id, grade)

document_counters                     PK (scope)
  current bigint
```

Every enum is `varchar` + a TypeScript enum, never a PostgreSQL enum type — the convention
`RateSource`, `BarcodeType` and `Currency` already set. `updated_at` carries
`DEFAULT now()` in DDL on both derived tables, because TypeORM's `upsert()` emits
`"updated_at" = DEFAULT` in its `DO UPDATE SET` clause and `DEFAULT` resolves to the
column's DDL default.

---

## Part 4 — API

```
POST   /warehouse-product/opening          multi-line IN,  cost_source MANUAL     editors
POST   /warehouse-product/issue            multi-line OUT                          editors
POST   /warehouse-product/regrade          A → BRAK, value-neutral                 editors
POST   /warehouse-product/reverse/:docId   exact negation of a document            editors
GET    /warehouse-product/movements        ledger: filters + { rows, total }       readers
GET    /warehouse-product/stock/:variantId balances per grade + cost + averages    readers
GET    /warehouse-product/dashboard        pieces · value UZS/USD · zero · recent  readers
POST   /stocktakes                         opens, snapshots system_qty             editors
GET    /stocktakes                         list, filter by status                  readers
GET    /stocktakes/:id                     header + lines + computed difference    readers
PATCH  /stocktakes/:id/lines               fill counts, add unknown-stock lines    editors
POST   /stocktakes/:id/complete            writes ADJUSTMENTs, locks               editors
```

No `PATCH` and no `DELETE` on movements or documents (D3) — asserted by tests, not merely
unimplemented. `movements` is the project's first genuinely unbounded list and the only
endpoint returning `{ rows, total }`; `limit` clamps 1..200, the way
`ExchangeRatesService.findAll` clamps.

Request DTOs take **positive** quantities; the service applies the sign per endpoint. A
client posting `qty: 5` to `/issue` must never write an IN.

| | read | write |
|---|---|---|
| admin, superadmin, warehouse keeper | ✓ | ✓ |
| director, workshop manager | ✓ | — |
| worker, sales, customer | — | — |

## Part 5 — Errors

| Situation | Code |
|---|---|
| unknown variant / document / stocktake | 404 |
| no exchange rate on or before the date | 404 (`findEffective`, unchanged) |
| insufficient stock (all failing lines listed) | 409 |
| positive adjustment on an uncosted variant | 409 |
| completing a stocktake that is not `IN_PROGRESS` | 409 |
| reversing a document twice | 409 |
| `client_ref` replay | 201 with `replayed: true` — the body says what happened; the status is not overloaded to say it |
| malformed body, bad date, unknown field | 400 |
| wrong role | 403 |

## Part 6 — Tests

Unit — `costing.spec.ts`: hand-computed mixed-currency sequences (AC 9), receipt onto zero
resets, proportional issue self-clears to exactly zero, 200 sequential receipts drift by 0.

e2e — `test/warehouse.e2e-spec.ts`, sentinel `E2W`, **`RolesGuard` not stubbed** so 403s are
real (AC 15 is unprovable otherwise; `JwtAuthGuard` alone is stubbed and sets a mutable
role). Proves: negative stock refused single-line, multi-line and same-variant-twice (D4);
concurrency — 5 simultaneous issues against stock covering 3, survivors exhaust it exactly
(W2); balances and costs equal the ledger aggregate, scoped to sentinel variants (AC 14);
grade separation with one shared average (D6/AC 11); `cost_source` on every row (AC 12);
stocktake with a movement inside the window (W5); reversal restores the balance; no
PATCH/DELETE (D3); role matrix (AC 15).

A true `TRUNCATE`-and-rebuild runs in the e2e against a disposable database, never against
one shared with other suites.

## Part 7 — Open questions this work raises

| # | Question | Decide when |
|---|---|---|
| W-a | Low-stock threshold — interim answer in W8 is "zero only" | owner, when the dashboard screen is designed |
| W-b | Period closing: may an ADJUSTMENT post into a month the owner has already reported on? | first month-end |
| W-c | Reservations for Phase 5 orders (`reserved_qty` on balances) — a rebuild, not a migration, so genuinely deferrable | Phase 5 design |
| W-d | Lot / batch traceability — **not** rescued by the rebuildable tables: lot identity must be on the immutable row at write time and cannot be reconstructed later | before the first fabric-traceability question, or never |
| W-e | Blind counting and recount-above-variance for stocktakes | after the first real stocktake |

## Part 7b — Decision 15: the cost table is gone (2026-08-23)

The owner removed `warehouse_product_costs` after review. The reasoning is the phase's own
scope: goods receipt is a later stage, this phase is forming stock, products and prices, and
cost must not exist in two places at once.

What that took out, in one pass:

- `warehouse_product_costs`, `costing.ts` and its spec, and every average in the codebase.
- `value_uzs` / `value_usd` on a movement. A1 argued for them **because** an issue was valued
  at two averages that no rate connects; with no averages, A1's premise is gone and the
  columns are orphans. A2 goes with them — there is no total to be the authority of.
- `cost_source = DERIVED`, and `cost_source` is now nullable: only a receipt has a cost, so
  only a receipt says where it came from.
- The uncosted-surplus refusal at stocktake completion, and the negative-value guard. Both
  guarded a total that no longer exists; the negative-**quantity** guard is untouched.

What replaced it: `ProductPricesService.costsInForce(variantIds, asOf)` — the canonical
`DISTINCT ON` read, narrowed to a set of variants, returning the frozen `{currency, cost,
rate}` triple. The dashboard values stock at `qty x cost-in-force` and reports `unvalued`
separately, because a price row saying "cost unknown" must never be read as zero.

Two things this trades away, recorded rather than argued:

- **An issue no longer records what left.** Value is a join at read time, so "what was the
  3 April issue worth" is answered by today's understanding of April's cost, not by a number
  frozen that day. A frozen number is the stronger form; it comes back with the receipt stage.
- **Acceptance criterion 9** (weighted average, unit-tested) is deferred with the machinery
  it tested.

## Part 7c — Decision 16: the movement is five columns (2026-08-23)

Reviewed column by column against one question — *what stops being answerable if this goes?*
Ten of fifteen columns had no answer.

| Removed | Why |
|---|---|
| `date`, `type`, `created_by`, `created_at`, `note` | copies of a document column. `type` in particular is a function of the document's type and the sign of `qty`, so it could never disagree — it could only be maintained |
| `unit_cost`, `currency`, `rate`, `cost_source` | the goods-receipt stage's business (decision 15). `cost_source` had already collapsed to a single possible value, which carries no information |
| `reverses_id` | moved to `documents.reverses_document_id`: a reversal undoes a *document*, so that is where the unique index belongs too |

What this buys beyond the narrower table: the warehouse no longer depends on
`ExchangeRatesModule` at all — a ledger that counts pieces needs no exchange rate — and an
opening balance and an issue now take the identical line shape, `{variantId, grade, qty}`.

What it costs, stated once: filtering the ledger by date or type is now a join to
`warehouse_product_documents`. The documents table is small and `document_id` is indexed, so
this is cheap — but it is not free, and it is the reason the header must exist. Without it,
five of those columns come straight back onto every line.

## Part 7d — Decision 18: the count is a document, not a session (2026-08-23)

Three council members — different models, different assigned angles, one of them briefed
specifically to defend the owner's position — reached the same conclusion independently.

**The session goes.** `stocktakes` was the only mutable table in an append-only module: a
state machine, rows updated over hours, and a `CANCELLED` status declared and never
implemented. Everything expensive about it existed to support *editing a draft*. Its review
step protected against nothing, because the counter, the data-entry person and the reviewer
are one human. Its `system_qty` snapshot was, by the design's own words, "for the eye" — never
used in any computation. And it was never exercised: no count was ever run, and the four-step
wizard §9 planned for it was never built.

A defect found on the way out, worth recording because it was the session's own justification
failing: `view()` returned `counted − system_qty` while `complete()` posted
`counted − current balance`. The review screen showed a number that was not what would post
whenever stock moved during the count — the exact trap W5 was written to defeat, surviving in
the read path.

**The count stays**, as a single atomic document:

```
POST /warehouse-product/count   { lines: [{ variantId, countedQty }] }
   lock variants → read balances → delta = counted − current → post the non-zero lines
```

The counter sends what is on the shelf, never a difference. That is not a stylistic
preference: ERPNext, Odoo, Zoho, Katana, InvenTree and inFlow were all checked and not one of
them asks a human for a delta. A hand-typed difference rests on a balance the counter read
hours earlier, and re-derives the one rule W5 exists to enforce inside a tired person's head.

**Why a count is still needed at all**, given the owner's argument that every discrepancy has
an enterable cause: because one class does not. A variant substitution — M picked, L shipped —
leaves the total correct, the ledger correct and `rebuild --check` clean, with only
`M +1 / L −1` wrong. Nothing in the system can see it. Without counting, the detection channel
is a failed pick in front of a customer, which becomes customer-facing the moment Phase 6 puts
a storefront on these balances.

**An accounting note, not acted on.** Uzbekistan's NSBU №19 (re-registered 12.08.2024, №3548)
requires инвентаризация and names two artefacts — инвентаризационная опись and сличительная
ведомость. The removed `stocktake_lines` shape (frozen system quantity, counted quantity,
only differing lines posted) was structurally identical to the ИНВ-3 / ИНВ-19 pair it did not
know it was copying. The requirement is on the *process* and is normally met with signed
paper, not with a table in this application — but if the owner's accountant wants the
statement generated from the system, the `jsonb` count sheet on the document is the cheap way
back.

## Part 8 — What review changed

Two independent reviews ran against the finished code. Both are recorded here because the
defects they found are the kind that pass every test.

**Two critical bugs, both off the happy path.**

1. **Regrading a variant's entire holding wiped its cost.** `applyValued` swept the total to
   zero whenever quantity passed through zero — and a full regrade takes the shelf to zero on
   its way to the other grade. The value belonged to stock that never left the building, so
   the sweep deleted money no movement had removed, and the next receipt then blended against
   a zero total. Fixed by sweeping only where residue can actually arise, and by applying a
   document's additions before its removals so a shelf never passes through a state it never
   had. Both halves are pinned by tests now.
2. **A repository read inside the ledger transaction.** The exchange-rate lookup ran inside
   `dataSource.transaction()`, taking a second pool connection while holding the first —
   exactly what W1 forbids. Ten concurrent receipts on different variants would have taken
   all ten pool connections and each waited forever for an eleventh, freezing every endpoint
   in the application. The rate is now resolved before the transaction opens.

**Also fixed:** the double-reversal race (a partial unique index on `reverses_id` now decides
it, since a service-side check is check-then-act); a raced `client_ref` surfacing as a 500
instead of a replay; stocktake completion reading balances before taking its locks; the
ledger's query parameters reaching PostgreSQL unvalidated (`?dateFrom=abc` was a 500);
stocktake lines accepting unknown variants; `rebuild --write` racing writers that had already
read a derived row; and money rounding once rather than per currency leg.

**Also cleaned up:** the PostgreSQL error helpers moved from `catalog/reference.service.ts`
to `src/shared/db-errors.ts` where three modules can share them honestly; document numbering
and the shelf key extracted into `warehouse/document-number.ts`; the stocktake's ledger
document renamed `ADJ-…` so it cannot be mistaken for the `ST-…` register it belongs to.

**A second, adversarial pass then broke it six more ways — all proven against a real
database, all now closed.**

- **Stock worth less than nothing.** Reversing a receipt after its goods were issued
  subtracted money the running total no longer contained: 9 pieces on the shelf and
  −999 990 so'm on the books, with the dashboard reporting a negative company stock value.
  The quantity guard cannot see this — a reversal *restores* pieces. `assertValueStaysReal`
  now folds the document's value the way the other guard folds its quantity.
- **Value discarded on the next receipt.** A reversal can leave a total standing on zero
  pieces, and `receipt()` reset instead of blending, so the residue vanished and the ledger
  stopped adding up. The reset (and `sweep()` with it) is **gone**: our arithmetic cannot
  produce rounding noise — a proportional issue takes exactly the whole total, a reversal is
  an exact negation — so a total standing on zero pieces is money, not noise. Discarding it
  was the only thing that could ever break `total == Σ(posted)`.
- **Free inventory through a sub-tiyin cost.** A receipt at 0.001 so'm rounded to a value of
  zero, which then passed every later guard, because they all count *pieces*. A stocktake
  could then conjure 999 free garments. Unit costs now start at one tiyin, a receipt worth
  nothing is refused outright, and the stocktake's "is it costed?" test asks about value.
- **`--check` was blind to impossible numbers.** It proved the derived tables equalled the
  ledger and never asked whether either was *legal* — it printed "no drift" over a negative
  balance. Since D14 removed the CHECK constraints, this is the only place that can ask. It
  now also reports negative quantities and values, and re-derives both averages.
- **$0.0000 garments.** `toUsd` rounded to two decimals while every column that stores it is
  `numeric(…,4)`: anything cheaper than ~125 so'm booked as zero dollars, permanently, on an
  immutable row.
- **Receipts onto discontinued variants.** Now refused; issues, regrades and counts are still
  allowed, because stock already on a retired variant has to be able to leave.

**One test-infrastructure fix that was not the warehouse's fault.** Every e2e suite now calls
`app.listen(0)` once. Left to itself supertest opens and closes an ephemeral server per
request, and across a few hundred requests one lands on a socket already closing — surfacing
as `Parse Error: Expected HTTP/` on an unrelated test. That flake had been intermittent for a
while; it is gone.

## Part 8 — Known accepted risks

- **No back-dated reposting.** A movement dated last month blends into today's average.
  Accepted deliberately (A5); the alternative is an async repost engine.
- **BRAK is valued at the A cost** (D6). A warehouse of rejects reports the same stock value
  as a warehouse of sellable goods. Correct per D6, surprising on a dashboard.
- **No `CANCELLED` stocktake in scope** — abandoned documents sit `IN_PROGRESS` with a
  rotting snapshot. `CANCELLED` is in the enum so the door stays open.
- **The negative-stock rule lives entirely in application code** (D14). Its proofs are the
  concurrency e2e and `WarehouseRebuildService.check()`, which refuses to call an impossible
  number healthy.
- **A total may stand on zero pieces** after a reversal, with a `NULL` average until the next
  receipt blends it. That is honest — the money was posted and never withdrawn — but it will
  look odd on a report, and it is the shape to watch if the numbers ever surprise the owner.
