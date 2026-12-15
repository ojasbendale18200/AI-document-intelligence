/// <reference types="node" />
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_ORG_ID = "00000000-0000-0000-0000-000000000001";

const PERMISSIONS: Array<{ name: string; description: string }> = [
  { name: "DOCUMENT_UPLOAD", description: "Upload invoice PDF documents" },
  { name: "DOCUMENT_VIEW", description: "View documents and extracted data" },
  { name: "DOCUMENT_PROCESS", description: "Run text extraction, AI extraction, validation, and PO matching" },
  { name: "DOCUMENT_DELETE", description: "Archive (soft-delete) documents" },
  { name: "PO_VIEW", description: "View purchase orders" },
  { name: "PO_CREATE", description: "Create purchase orders" },
  { name: "PO_EDIT", description: "Edit purchase orders" },
  { name: "PO_DELETE", description: "Delete purchase orders" },
  { name: "REVIEW_VIEW", description: "View review tasks and discrepancies" },
  { name: "REVIEW_DECIDE", description: "Approve, reject, or request correction on review tasks" },
  { name: "REVIEW_ASSIGN", description: "Assign review tasks to reviewers" },
  { name: "ANALYTICS_VIEW", description: "View analytics dashboard and reports" },
  { name: "AUDIT_VIEW", description: "View audit timeline logs" },
  { name: "ASSISTANT_QUERY", description: "Ask AI Document Assistant questions over organization documents" },
  { name: "USER_MANAGE", description: "Create, edit, and activate/deactivate users and roles" },
];

const ROLES: Record<string, { description: string; permissions: string[] }> = {
  ADMIN: {
    description: "Organization administrator with full access to users, settings, and operations.",
    permissions: PERMISSIONS.map((p) => p.name),
  },
  FINANCE_MANAGER: {
    description: "Manages financial operations, purchase orders, analytics, and review assignments.",
    permissions: [
      "DOCUMENT_UPLOAD",
      "DOCUMENT_VIEW",
      "DOCUMENT_PROCESS",
      "DOCUMENT_DELETE",
      "PO_VIEW",
      "PO_CREATE",
      "PO_EDIT",
      "PO_DELETE",
      "REVIEW_VIEW",
      "REVIEW_DECIDE",
      "REVIEW_ASSIGN",
      "ANALYTICS_VIEW",
      "AUDIT_VIEW",
      "ASSISTANT_QUERY",
    ],
  },
  FINANCE_USER: {
    description: "Handles day-to-day invoice uploads and AI processing.",
    permissions: [
      "DOCUMENT_UPLOAD",
      "DOCUMENT_VIEW",
      "DOCUMENT_PROCESS",
      "PO_VIEW",
      "ANALYTICS_VIEW",
      "ASSISTANT_QUERY",
    ],
  },
  REVIEWER: {
    description: "Reviews flagged invoices, inspects discrepancies, and submits decisions.",
    permissions: [
      "DOCUMENT_VIEW",
      "REVIEW_VIEW",
      "REVIEW_DECIDE",
      "ANALYTICS_VIEW",
      "AUDIT_VIEW",
      "ASSISTANT_QUERY",
    ],
  },
  AUDITOR: {
    description: "Read-only access to invoices, processing history, audit logs, and analytics.",
    permissions: [
      "DOCUMENT_VIEW",
      "PO_VIEW",
      "REVIEW_VIEW",
      "ANALYTICS_VIEW",
      "AUDIT_VIEW",
      "ASSISTANT_QUERY",
    ],
  },
};

const SEED_USERS: Array<{ name: string; email: string; role: string }> = [
  { name: "Neha", email: "neha@abc.com", role: "ADMIN" },
  { name: "Rahul", email: "rahul@abc.com", role: "FINANCE_MANAGER" },
  { name: "Ojas", email: "ojas@abc.com", role: "FINANCE_USER" },
  { name: "Priya", email: "priya@abc.com", role: "REVIEWER" },
  { name: "Amit", email: "amit@abc.com", role: "AUDITOR" },
];

async function main() {
  console.log("Seeding permissions...");
  const permissionMap = new Map<string, string>();
  for (const perm of PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { name: perm.name },
      update: { description: perm.description },
      create: perm,
    });
    permissionMap.set(record.name, record.id);
  }

  console.log("Seeding roles and role-permissions...");
  const roleMap = new Map<string, string>();
  for (const [roleName, config] of Object.entries(ROLES)) {
    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: { description: config.description },
      create: { name: roleName, description: config.description },
    });
    roleMap.set(role.name, role.id);

    await prisma.rolePermission.deleteMany({
      where: { roleId: role.id },
    });

    await prisma.rolePermission.createMany({
      data: config.permissions.map((permName) => ({
        roleId: role.id,
        permissionId: permissionMap.get(permName)!,
      })),
    });
  }

  console.log("Seeding demo organization and members...");
  const defaultPasswordHash = await bcrypt.hash("Password@123", 10);

  const createdUsers: Array<{ id: string; email: string; role: string }> = [];
  for (const u of SEED_USERS) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name },
      create: {
        name: u.name,
        email: u.email,
        passwordHash: defaultPasswordHash,
        isActive: true,
      },
    });
    createdUsers.push({ id: user.id, email: user.email, role: u.role });
  }

  const adminUser = createdUsers.find((u) => u.role === "ADMIN")!;
  const demoOrg = await prisma.organization.upsert({
    where: { slug: "inspiron-demo" },
    update: { name: "Inspiron Demo Corp", isDemo: true, adminUserId: adminUser.id },
    create: {
      id: DEMO_ORG_ID,
      name: "Inspiron Demo Corp",
      slug: "inspiron-demo",
      isActive: true,
      isDemo: true,
      adminUserId: adminUser.id,
    },
  });

  for (const u of createdUsers) {
    const roleId = roleMap.get(u.role)!;
    await prisma.organizationMember.upsert({
      where: { userId: u.id },
      update: { organizationId: demoOrg.id, roleId },
      create: {
        userId: u.id,
        organizationId: demoOrg.id,
        roleId,
      },
    });
  }

  console.log("Seed completed: 14 permissions, 5 roles, 1 demo organization, 5 members.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
