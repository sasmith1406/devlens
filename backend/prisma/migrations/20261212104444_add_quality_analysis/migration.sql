-- CreateTable
CREATE TABLE "QualityAnalysis" (
    "id" SERIAL NOT NULL,
    "repositoryId" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "security" INTEGER NOT NULL,
    "reliability" INTEGER NOT NULL,
    "maintainability" INTEGER NOT NULL,
    "codeQuality" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "findings" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QualityAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QualityAnalysis_repositoryId_createdAt_idx" ON "QualityAnalysis"("repositoryId", "createdAt");

-- AddForeignKey
ALTER TABLE "QualityAnalysis" ADD CONSTRAINT "QualityAnalysis_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
