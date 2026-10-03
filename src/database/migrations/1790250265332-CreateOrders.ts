import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrders1790250265332 implements MigrationInterface {
  name = 'CreateOrders1790250265332';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "orders" (
         "id"          SERIAL                   NOT NULL,
         "number"      character varying(30)    NOT NULL,
         "type"        character varying(12)    NOT NULL,
         "channel"     character varying(10)    NOT NULL,
         "status"      character varying(12)    NOT NULL,
         "date"        date                     NOT NULL,
         "customer_id" integer,
         "currency"    character varying(3)     NOT NULL,
         "rate"        numeric(14, 2),
         "document_id" integer,
         "client_ref"  character varying(64),
         "note"        text,
         "created_by"  integer                  NOT NULL,
         "created_at"  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at"  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "UQ_4e174e347d448617acdf98fef0d" UNIQUE ("number"),
         CONSTRAINT "UQ_d23daeb8bdfda4d879c034c2dbf" UNIQUE ("client_ref"),
         CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_order_date" ON "orders" ("date", "id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "order_items" (
         "id"         SERIAL                   NOT NULL,
         "order_id"   integer                  NOT NULL,
         "variant_id" integer                  NOT NULL,
         "qty"        integer                  NOT NULL,
         "price"      numeric(14, 2)           NOT NULL,
         "discount"   numeric(14, 2)           NOT NULL DEFAULT '0',
         "total"      numeric(14, 2)           NOT NULL,
         "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_order_items_order" ON "order_items" ("order_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "orders"
          ADD CONSTRAINT "FK_772d0ce0473ac2ccfa26060dbe9" 
          FOREIGN KEY ("customer_id") 
          REFERENCES "customers" ("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders"
          ADD CONSTRAINT "FK_deedc76d1171bbde83de25ed9a3" 
          FOREIGN KEY ("document_id") 
          REFERENCES "warehouse_product_documents" ("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders"
          ADD CONSTRAINT "FK_574a2f0932043d4e4baf188ee05" 
          FOREIGN KEY ("created_by") 
          REFERENCES "users" ("id") 
          ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_items" 
          ADD CONSTRAINT "FK_145532db85752b29c57d2b7b1f1" 
          FOREIGN KEY ("order_id") 
          REFERENCES "orders" ("id") 
          ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_items"
          ADD CONSTRAINT "FK_db2d0ea722e16e0fe8ab3bce111" 
          FOREIGN KEY ("variant_id")
          REFERENCES "product_variants" ("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "order_items" DROP CONSTRAINT "FK_db2d0ea722e16e0fe8ab3bce111"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_items" DROP CONSTRAINT "FK_145532db85752b29c57d2b7b1f1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_574a2f0932043d4e4baf188ee05"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_deedc76d1171bbde83de25ed9a3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_772d0ce0473ac2ccfa26060dbe9"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_order_items_order"`);
    await queryRunner.query(`DROP TABLE "order_items"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_order_date"`);
    await queryRunner.query(`DROP TABLE "orders"`);
  }
}
