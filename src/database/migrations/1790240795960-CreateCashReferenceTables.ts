import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCashReferenceTables1790240795960 implements MigrationInterface {
  name = 'CreateCashReferenceTables1790240795960';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "cash_accounts" (
         "id"         SERIAL                   NOT NULL,
         "name"       character varying(100)   NOT NULL,
         "currency"   character varying(3)     NOT NULL,
         "sort_order" integer                  NOT NULL DEFAULT '0',
         "is_active"  boolean                  NOT NULL DEFAULT true,
         "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "UQ_0405fa08de77e55939fe5028444" UNIQUE ("name"),
         CONSTRAINT "PK_c10b1fd07d801b17fb333711b2b" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `CREATE TABLE "cash_categories" (
         "id"         SERIAL                   NOT NULL,
         "name"       character varying(100)   NOT NULL,
         "direction"  character varying(3)     NOT NULL,
         "is_active"  boolean                  NOT NULL DEFAULT true,
         "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "PK_eb8a178c2f1c1eab39af8827a4e" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_cash_category_name_direction" ON "cash_categories" ("name", "direction") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."UQ_cash_category_name_direction"`,
    );
    await queryRunner.query(`DROP TABLE "cash_categories"`);
    await queryRunner.query(`DROP TABLE "cash_accounts"`);
  }
}
