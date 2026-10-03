import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrderReturns1791007017601 implements MigrationInterface {
  name = 'CreateOrderReturns1791007017601';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "order_returns" (
         "id"          SERIAL                   NOT NULL,
         "number"      character varying(30)    NOT NULL,
         "order_id"    integer                  NOT NULL,
         "date"        date                     NOT NULL,
         "document_id" integer,
         "client_ref"  character varying(64),
         "note"        text,
         "created_by"  integer                  NOT NULL,
         "created_at"  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at"  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "UQ_9ba58d8e5ccbe9beb4633b811b9" UNIQUE ("number"),
         CONSTRAINT "UQ_a4e2b46c04a090ddff0cb4dd39e" UNIQUE ("client_ref"),
         CONSTRAINT "PK_579752300589723ade9af5f1122" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_order_returns_order" ON "order_returns" ("order_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "order_return_items" (
         "id"              SERIAL                   NOT NULL,
         "order_return_id" integer                  NOT NULL,
         "order_item_id"   integer                  NOT NULL,
         "qty"             integer                  NOT NULL,
         "total"           numeric(14, 2)           NOT NULL,
         "created_at"      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at"      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "PK_7bbc4691bc1819d444e054a32ba" PRIMARY KEY ("id")
       )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_order_return_items_item" ON "order_return_items"  ("order_item_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_order_return_items_return" ON "order_return_items"  ("order_return_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "order_returns"
          ADD CONSTRAINT "FK_bcd8e1a275860e70f3a876d718f" 
          FOREIGN KEY ("order_id") 
          REFERENCES "orders" ("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_returns"
          ADD CONSTRAINT "FK_def044b7ecf1e23f8d57841f437" 
          FOREIGN KEY ("document_id") 
          REFERENCES "warehouse_product_documents" ("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_returns"
          ADD CONSTRAINT "FK_22e1f134c00696a834830e4c5f6" 
          FOREIGN KEY ("created_by") 
          REFERENCES "users" ("id")
          ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_return_items"
          ADD CONSTRAINT "FK_83305ff274073c397214d8805d2" 
          FOREIGN KEY ("order_return_id") 
          REFERENCES "order_returns" ("id") 
          ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_return_items"
          ADD CONSTRAINT "FK_eae12aa6834fffd313614e6f006" 
          FOREIGN KEY ("order_item_id") 
          REFERENCES "order_items" ("id") 
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "order_return_items" DROP CONSTRAINT "FK_eae12aa6834fffd313614e6f006"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_return_items" DROP CONSTRAINT "FK_83305ff274073c397214d8805d2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_returns" DROP CONSTRAINT "FK_22e1f134c00696a834830e4c5f6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_returns" DROP CONSTRAINT "FK_def044b7ecf1e23f8d57841f437"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_returns" DROP CONSTRAINT "FK_bcd8e1a275860e70f3a876d718f"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_order_return_items_return"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_order_return_items_item"`,
    );
    await queryRunner.query(`DROP TABLE "order_return_items"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_order_returns_order"`);
    await queryRunner.query(`DROP TABLE "order_returns"`);
  }
}
