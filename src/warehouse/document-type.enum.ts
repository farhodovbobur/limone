/**
 * The four kinds of paper a movement can belong to.
 *
 * Its own file rather than a member of the entity, because the admin app reads
 * this enum too and the entity imports TypeORM — which does not belong in a
 * browser bundle. Same reason the `*-fields.schema.ts` files exist.
 */
export enum DocumentType {
  /** "What was in the room on day one" — the only way stock exists before production. */
  OPENING = 'OPENING',
  ISSUE = 'ISSUE',
  /**
   * A correction, from either of two doors: a physical count, where the shelf
   * says one thing and the ledger another; or one line of a document taken
   * back on its own, where the rest of that document still stands.
   *
   * The second is deliberately not a REVERSAL — the receipt happened, one
   * garment on it did not (owner decision 2026-09-05).
   */
  ADJUSTMENT = 'ADJUSTMENT',
  /** The exact negation of another document — how a mistake is corrected (D3). */
  REVERSAL = 'REVERSAL',
}
