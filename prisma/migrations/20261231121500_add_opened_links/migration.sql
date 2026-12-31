-- CreateTable
CREATE TABLE "OpenedLink" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpenedLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OpenedLink_userId_idx" ON "OpenedLink"("userId");

-- AddForeignKey
ALTER TABLE "OpenedLink" ADD CONSTRAINT "OpenedLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
