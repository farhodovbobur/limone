import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMovementCorrection1788610078099 implements MigrationInterface {
  name = 'AddMovementCorrection1788610078099';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "warehouse_product_movements"
          ADD "corrects_movement_id" integer`,
    );

    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_movement_corrects"
          ON "warehouse_product_movements" ("corrects_movement_id")
          WHERE "corrects_movement_id" IS NOT NULL`,
    );

    await queryRunner.query(
      `ALTER TABLE "warehouse_product_movements"
          ADD CONSTRAINT "FK_movement_corrects_movement"
          FOREIGN KEY ("corrects_movement_id")
          REFERENCES "warehouse_product_movements"("id")
          ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "warehouse_product_movements"
          DROP CONSTRAINT "FK_movement_corrects_movement"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_movement_corrects"`);
    await queryRunner.query(
      `ALTER TABLE "warehouse_product_movements"
          DROP COLUMN "corrects_movement_id"`,
    );
  }
}
