-- CreateEnum
CREATE TYPE "AssessmentType" AS ENUM ('CODING_TEST', 'TAKE_HOME', 'APTITUDE_TEST', 'OTHER');

-- CreateEnum
CREATE TYPE "AssessmentStatus" AS ENUM ('PENDING', 'PASSED', 'FAILED');

-- CreateTable
CREATE TABLE "Assessment" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "type" "AssessmentType" NOT NULL,
    "typeDescription" TEXT,
    "deadline" TIMESTAMPTZ(3),
    "status" "AssessmentStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Assessment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Assessment_applicationId_idx" ON "Assessment"("applicationId");

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
