-- "join_planet" was in the schema but no earlier migration created it.
-- CreateTable
CREATE TABLE "join_planet" (
    "id" SERIAL NOT NULL,
    "firstName" VARCHAR(100) NOT NULL,
    "firstNameAr" VARCHAR(100),
    "lastName" VARCHAR(100) NOT NULL,
    "lastNameAr" VARCHAR(100),
    "description" TEXT NOT NULL,
    "descriptionAr" TEXT,
    "email" VARCHAR(254) NOT NULL,
    "phoneNumber" VARCHAR(32) NOT NULL,
    "source" VARCHAR(80),
    "createdOn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "join_planet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscribers" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "language" VARCHAR(2) NOT NULL DEFAULT 'en',
    "createdOn" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscribers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "join_planet_createdOn_id_idx" ON "join_planet"("createdOn", "id");

-- CreateIndex
CREATE UNIQUE INDEX "subscribers_email_key" ON "subscribers"("email");

-- CreateIndex
CREATE INDEX "subscribers_createdOn_id_idx" ON "subscribers"("createdOn", "id");

