-- 1. Create Organization & OrganizationMember tables first
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "adminUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrganizationMember" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrganizationMember_pkey" PRIMARY KEY ("id")
);

-- 2. Add organizationId as nullable first so existing rows can be backfilled safely
ALTER TABLE "AuditLog" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "Document" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "DocumentProcessingStep" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "Invoice" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "PurchaseOrder" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "ReviewTask" ADD COLUMN "organizationId" TEXT;

-- 3. Backfill existing users & business data into the default demo organization
DO $$
DECLARE
    default_org_id TEXT := '00000000-0000-0000-0000-000000000001';
    admin_id TEXT;
BEGIN
    SELECT id INTO admin_id FROM "User" WHERE email = 'neha@abc.com' LIMIT 1;
    IF admin_id IS NULL THEN
        SELECT id INTO admin_id FROM "User" ORDER BY "createdAt" ASC LIMIT 1;
    END IF;

    IF admin_id IS NOT NULL THEN
        INSERT INTO "Organization" ("id", "name", "slug", "isActive", "isDemo", "adminUserId", "createdAt", "updatedAt")
        VALUES (default_org_id, 'Inspiron Demo Corp', 'inspiron-demo', true, true, admin_id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        ON CONFLICT ("id") DO NOTHING;

        INSERT INTO "OrganizationMember" ("id", "userId", "organizationId", "roleId", "createdAt")
        SELECT gen_random_uuid()::TEXT, u."id", default_org_id, u."roleId", CURRENT_TIMESTAMP
        FROM "User" u;

        UPDATE "Document" SET "organizationId" = default_org_id WHERE "organizationId" IS NULL;
        UPDATE "Invoice" SET "organizationId" = default_org_id WHERE "organizationId" IS NULL;
        UPDATE "PurchaseOrder" SET "organizationId" = default_org_id WHERE "organizationId" IS NULL;
        UPDATE "ReviewTask" SET "organizationId" = default_org_id WHERE "organizationId" IS NULL;
        UPDATE "AuditLog" SET "organizationId" = default_org_id WHERE "organizationId" IS NULL;
        UPDATE "DocumentProcessingStep" SET "organizationId" = default_org_id WHERE "organizationId" IS NULL;
    END IF;
END $$;

-- 4. Enforce NOT NULL now that existing rows are backfilled
ALTER TABLE "AuditLog" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "Document" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "DocumentProcessingStep" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "Invoice" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "PurchaseOrder" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "ReviewTask" ALTER COLUMN "organizationId" SET NOT NULL;

-- 5. Drop old User.roleId & PurchaseOrder_poNumber_key
ALTER TABLE "User" DROP CONSTRAINT "User_roleId_fkey";
DROP INDEX "PurchaseOrder_poNumber_key";
DROP INDEX "User_roleId_idx";
ALTER TABLE "User" DROP COLUMN "roleId";

-- 6. Create Indexes
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");
CREATE UNIQUE INDEX "Organization_adminUserId_key" ON "Organization"("adminUserId");
CREATE UNIQUE INDEX "OrganizationMember_userId_key" ON "OrganizationMember"("userId");
CREATE INDEX "OrganizationMember_organizationId_idx" ON "OrganizationMember"("organizationId");
CREATE INDEX "OrganizationMember_roleId_idx" ON "OrganizationMember"("roleId");
CREATE UNIQUE INDEX "OrganizationMember_userId_organizationId_key" ON "OrganizationMember"("userId", "organizationId");

CREATE INDEX "AuditLog_organizationId_idx" ON "AuditLog"("organizationId");
CREATE INDEX "Document_organizationId_idx" ON "Document"("organizationId");
CREATE INDEX "DocumentProcessingStep_organizationId_idx" ON "DocumentProcessingStep"("organizationId");
CREATE INDEX "Invoice_organizationId_idx" ON "Invoice"("organizationId");
CREATE INDEX "PurchaseOrder_organizationId_idx" ON "PurchaseOrder"("organizationId");
CREATE UNIQUE INDEX "PurchaseOrder_organizationId_poNumber_key" ON "PurchaseOrder"("organizationId", "poNumber");
CREATE INDEX "ReviewTask_organizationId_idx" ON "ReviewTask"("organizationId");

-- 7. Add Foreign Keys
ALTER TABLE "Document" ADD CONSTRAINT "Document_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReviewTask" ADD CONSTRAINT "ReviewTask_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentProcessingStep" ADD CONSTRAINT "DocumentProcessingStep_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrganizationMember" ADD CONSTRAINT "OrganizationMember_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
