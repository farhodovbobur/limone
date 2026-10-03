import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCashLedger1790242103092 implements MigrationInterface {
  name = 'CreateCashLedger1790242103092';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "cash_account_balances" (
         "id"         SERIAL                   NOT NULL,
         "account_id" integer                  NOT NULL,
         "amount"     numeric(14, 2)           NOT NULL DEFAULT '0',
         "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "PK_ffe4e790bac2ee584f8787a7939" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_cash_balance_account" ON "cash_account_balances" ("account_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cash_transactions" (
         "id"                      SERIAL                   NOT NULL,
         "number"                  character varying(30)    NOT NULL,
         "account_id"              integer                  NOT NULL,
         "date"                    date                     NOT NULL,
         "direction"               character varying(3)     NOT NULL,
         "amount"                  numeric(14, 2)           NOT NULL,
         "currency"                character varying(3)     NOT NULL,
         "rate"                    numeric(14, 2),
         "category_id"             integer,
         "ref_type"                character varying(20),
         "ref_id"                  integer,
         "transfer_id"             uuid,
         "reverses_transaction_id" integer,
         "client_ref"              character varying(64),
         "note"                    text,
         "created_by"              integer                  NOT NULL,
         "created_at"              TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at"              TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "UQ_e90ad526ce93372cba7a5058aff" UNIQUE ("number"),
         CONSTRAINT "UQ_ee10088f366a6a01d06702938e3" UNIQUE ("client_ref"),
         CONSTRAINT "PK_df7299c9dda9bf4b78d874e588e" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cash_transfer" ON "cash_transactions" ("transfer_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_cash_reverses" ON "cash_transactions" ("reverses_transaction_id") WHERE "reverses_transaction_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cash_account_date" ON "cash_transactions" ("account_id", "date", "id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_account_balances" 
          ADD CONSTRAINT "FK_4e97fe0b5dd0dba2e65fdcea18c" 
          FOREIGN KEY ("account_id") 
          REFERENCES "cash_accounts"("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_transactions" 
          ADD CONSTRAINT "FK_a13a2435c3e4599d966f79c4e83" 
          FOREIGN KEY ("account_id") 
          REFERENCES "cash_accounts"("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_transactions" 
          ADD CONSTRAINT "FK_0e32a9902c05f88bc1dfe0ccf41" 
          FOREIGN KEY ("category_id") 
          REFERENCES "cash_categories"("id")
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_transactions" 
          ADD CONSTRAINT "FK_cf9c42bc510cf5fd22b40e72902" 
          FOREIGN KEY ("reverses_transaction_id") 
          REFERENCES "cash_transactions"("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_transactions" 
          ADD CONSTRAINT "FK_7a580139d5031ae18b78cbc46e3" 
          FOREIGN KEY ("created_by") 
          REFERENCES "users"("id") 
          ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cash_transactions" DROP CONSTRAINT "FK_7a580139d5031ae18b78cbc46e3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_transactions" DROP CONSTRAINT "FK_cf9c42bc510cf5fd22b40e72902"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_transactions" DROP CONSTRAINT "FK_0e32a9902c05f88bc1dfe0ccf41"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_transactions" DROP CONSTRAINT "FK_a13a2435c3e4599d966f79c4e83"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cash_account_balances" DROP CONSTRAINT "FK_4e97fe0b5dd0dba2e65fdcea18c"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_cash_account_date"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_cash_reverses"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_cash_transfer"`);
    await queryRunner.query(`DROP TABLE "cash_transactions"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_cash_balance_account"`);
    await queryRunner.query(`DROP TABLE "cash_account_balances"`);
  }
}
