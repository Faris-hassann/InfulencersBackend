-- AlterTable
ALTER TABLE "article_categories" DROP COLUMN "descriptionEn",
DROP COLUMN "descriptionAr",
ADD COLUMN "imageUrl" VARCHAR(2048) NOT NULL DEFAULT '';
