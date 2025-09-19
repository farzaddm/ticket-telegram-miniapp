import { MigrationInterface, QueryRunner } from "typeorm";

export class InitSchema1758266228999 implements MigrationInterface {
    name = 'InitSchema1758266228999'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TYPE "public"."purchase_status_enum" RENAME TO "purchase_status_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."purchase_status_enum" AS ENUM('pending', 'paid', 'failed')`);
        await queryRunner.query(`ALTER TABLE "purchase" ALTER COLUMN "status" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "purchase" ALTER COLUMN "status" TYPE "public"."purchase_status_enum" USING "status"::"text"::"public"."purchase_status_enum"`);
        await queryRunner.query(`ALTER TABLE "purchase" ALTER COLUMN "status" SET DEFAULT 'pending'`);
        await queryRunner.query(`DROP TYPE "public"."purchase_status_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."purchase_status_enum_old" AS ENUM('pending', 'paid', 'failed', 'refunded')`);
        await queryRunner.query(`ALTER TABLE "purchase" ALTER COLUMN "status" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "purchase" ALTER COLUMN "status" TYPE "public"."purchase_status_enum_old" USING "status"::"text"::"public"."purchase_status_enum_old"`);
        await queryRunner.query(`ALTER TABLE "purchase" ALTER COLUMN "status" SET DEFAULT 'pending'`);
        await queryRunner.query(`DROP TYPE "public"."purchase_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."purchase_status_enum_old" RENAME TO "purchase_status_enum"`);
    }

}
