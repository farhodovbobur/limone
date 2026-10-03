import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCustomers1790247212478 implements MigrationInterface {
  name = 'CreateCustomers1790247212478';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "customers" (
         "id"         SERIAL                   NOT NULL,
         "name"       character varying(150)   NOT NULL,
         "phone"      character varying(16),
         "note"       text,
         "is_active"  boolean                  NOT NULL DEFAULT true,
         "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
         CONSTRAINT "UQ_88acd889fbe17d0e16cc4bc9174" UNIQUE ("phone"),
         CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id")
       )`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "customers"`);
  }
}
