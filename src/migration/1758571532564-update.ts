import { MigrationInterface, QueryRunner } from "typeorm";

export class UpdateTournamentFloat1699999999999 implements MigrationInterface {
  name = "UpdateTournamentFloat1699999999999";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tournament" ALTER COLUMN "ton" TYPE double precision`);
    await queryRunner.query(`ALTER TABLE "tournament" ALTER COLUMN "star" TYPE double precision`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tournament" ALTER COLUMN "ton" TYPE integer`);
    await queryRunner.query(`ALTER TABLE "tournament" ALTER COLUMN "star" TYPE integer`);
  }
}