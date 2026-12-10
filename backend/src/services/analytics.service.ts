import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";
import type { AnalyticsDateFilter } from "../validators/analytics.validator.js";
import {
  buildAnalyticsDateWhere,
  getAnalyticsDateRange,
} from "../utils/analytics-date-filter.js";

export async function getOverviewAnalytics(
  organizationId: string,
  filters: AnalyticsDateFilter,
) {
  const dateFilter = buildAnalyticsDateWhere(filters);
  const activeDocumentWhere = {
    ...dateFilter,
    organizationId,
    deletedAt: null,
  };

  // Execute independent database queries concurrently
  const [
    documentStatusGroups,

    pendingReviews,
    inProgressReviews,
    resolvedReviews,
    approvedReviews,
    rejectedReviews,
    correctionReviews,

    invoiceStats,
  ] = await Promise.all([
    // Document analytics (all statuses, excluding soft-deleted)
    prisma.document.groupBy({
      by: ["status"],
      where: activeDocumentWhere,
      _count: {
        _all: true,
      },
    }),

    // Review analytics
    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        organizationId,
        document: { deletedAt: null },
        status: "PENDING",
      },
    }),

    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        organizationId,
        document: { deletedAt: null },
        status: "IN_PROGRESS",
      },
    }),

    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        organizationId,
        document: { deletedAt: null },
        status: "RESOLVED",
      },
    }),

    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        organizationId,
        document: { deletedAt: null },
        status: "RESOLVED",
        decision: "APPROVE",
      },
    }),

    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        organizationId,
        document: { deletedAt: null },
        status: "RESOLVED",
        decision: "REJECT",
      },
    }),

    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        organizationId,
        document: { deletedAt: null },
        status: "RESOLVED",
        decision: "CORRECT",
      },
    }),

    // Financial analytics
    prisma.invoice.aggregate({
      where: {
        document: activeDocumentWhere,
      },

      _count: {
        id: true,
      },

      _sum: {
        totalAmount: true,
      },

      _avg: {
        totalAmount: true,
      },
    }),
  ]);

  const statusCounts: Record<string, number> = {};
  let totalDocuments = 0;
  for (const group of documentStatusGroups) {
    statusCounts[group.status] = group._count._all;
    totalDocuments += group._count._all;
  }

  return {
    documents: {
      total: totalDocuments,
      uploaded: statusCounts["UPLOADED"] ?? 0,
      processing: statusCounts["PROCESSING"] ?? 0,
      textExtracted: statusCounts["TEXT_EXTRACTED"] ?? 0,
      aiExtracted: statusCounts["AI_EXTRACTED"] ?? 0,
      validationPassed: statusCounts["VALIDATION_PASSED"] ?? 0,
      completed: statusCounts["COMPLETED"] ?? 0,
      poMatched: statusCounts["PO_MATCHED"] ?? 0,
      reviewRequired: statusCounts["REVIEW_REQUIRED"] ?? 0,
      correctionRequired: statusCounts["CORRECTION_REQUIRED"] ?? 0,
      approved: statusCounts["APPROVED"] ?? 0,
      rejected: statusCounts["REJECTED"] ?? 0,
      failed: statusCounts["FAILED"] ?? 0,
      statusCounts,
    },

    reviews: {
      pending: pendingReviews,
      inProgress: inProgressReviews,
      resolved: resolvedReviews,
      approved: approvedReviews,
      rejected: rejectedReviews,
      correctionRequested: correctionReviews,
    },

    financial: {
      invoiceCount: invoiceStats._count.id,
      totalInvoiceValue: invoiceStats._sum.totalAmount ?? 0,
      averageInvoiceValue: invoiceStats._avg.totalAmount ?? 0,
    },
  };
}

export async function getDocumentProcessingAnalytics(
  organizationId: string,
  filters: AnalyticsDateFilter,
) {
  const dateFilter = {
    ...buildAnalyticsDateWhere(filters),
    organizationId,
    document: { deletedAt: null },
  };

  // 2. Fetch processing statistics concurrently
  const [statusStats, stepStats] = await Promise.all([
    // Group processing records by status
    prisma.documentProcessingStep.groupBy({
      by: ["status"],

      where: dateFilter,

      _count: {
        _all: true,
      },
    }),

    // Group processing records by node and status
    prisma.documentProcessingStep.groupBy({
      by: ["stepName", "status"],

      where: {
        ...dateFilter,
        durationMs: {
          not: null,
        },
      },

      _count: {
        _all: true,
      },

      _avg: {
        durationMs: true,
      },
    }),
  ]);

  // 3. Convert status statistics into an easily accessible object
  const statusCounts: Record<string, number> = {};

  for (const item of statusStats) {
    statusCounts[item.status] = item._count._all;
  }

  // 4. Extract individual status counts
  const completed = statusCounts["COMPLETED"] ?? 0;
  const failed = statusCounts["FAILED"] ?? 0;
  const skipped = statusCounts["SKIPPED"] ?? 0;
  const processing = statusCounts["PROCESSING"] ?? 0;
  const pending = statusCounts["PENDING"] ?? 0;

  // 5. Calculate technical execution success rate
  const finishedAttempts = completed + failed;

  const successRate =
    finishedAttempts > 0
      ? Number(((completed / finishedAttempts) * 100).toFixed(2))
      : 0;

  // 6. Calculate overall average duration
  const durationRecords = await prisma.documentProcessingStep.aggregate({
    where: {
      ...dateFilter,
      durationMs: {
        not: null,
      },
    },

    _avg: {
      durationMs: true,
    },
  });

  // 7. Prepare individual node performance
  const stepPerformance = stepStats.reduce<
    Record<
      string,
      {
        stepName: string;
        completed: number;
        failed: number;
        skipped: number;
        averageDurationMs: number;
      }
    >
  >((result, item) => {
    const { stepName, status } = item;

    if (!result[stepName]) {
      result[stepName] = {
        stepName,
        completed: 0,
        failed: 0,
        skipped: 0,
        averageDurationMs: 0,
      };
    }

    const currentStep = result[stepName];

    if (status === "COMPLETED") {
      currentStep.completed = item._count._all;
    }

    if (status === "FAILED") {
      currentStep.failed = item._count._all;
    }

    if (status === "SKIPPED") {
      currentStep.skipped = item._count._all;
    }

    currentStep.averageDurationMs =
      item._avg.durationMs ?? currentStep.averageDurationMs;

    return result;
  }, {});

  // 8. Return analytics
  return {
    summary: {
      totalSteps: Object.values(statusCounts).reduce(
        (total, count) => total + count,
        0,
      ),

      completed,
      failed,
      skipped,
      processing,
      pending,

      successRate,

      averageDurationMs: durationRecords._avg.durationMs ?? 0,
    },

    stepPerformance: Object.values(stepPerformance),
  };
}

export async function getFinancialAnalytics(
  organizationId: string,
  filters: AnalyticsDateFilter,
) {
  // 1. Build document date filter
  const { startDate, exclusiveEndDate } = getAnalyticsDateRange(filters);

  const documentDateFilter = {
    organizationId,
    document: {
      deletedAt: null,
      ...(startDate || exclusiveEndDate
        ? {
            createdAt: {
              ...(startDate && { gte: startDate }),
              ...(exclusiveEndDate && { lt: exclusiveEndDate }),
            },
          }
        : {}),
    },
  };

  // 2. Fetch all invoices within the selected period
  const invoices = await prisma.invoice.findMany({
    where: documentDateFilter,

    select: {
      supplierName: true,
      currency: true,
      subtotal: true,
      taxAmount: true,
      totalAmount: true,
      taxRatePercent: true,
    },
  });

  // 3. Group financial data by currency
  const currencySummary: Record<
    string,
    {
      currency: string;
      invoiceCount: number;
      totalSubtotal: number;
      totalTax: number;
      totalInvoiceValue: number;
      averageInvoiceValue: number;
    }
  > = {};

  // 4. Group supplier spending by currency and supplier
  const supplierSummary: Record<
    string,
    {
      supplierName: string;
      currency: string;
      invoiceCount: number;
      totalInvoiceValue: number;
    }
  > = {};

  for (const invoice of invoices) {
    const currency = invoice.currency?.trim().toUpperCase() || "UNKNOWN";

    const supplierName = invoice.supplierName?.trim() || "Unknown Supplier";

    const totalAmount = invoice.totalAmount ?? 0;
    const subtotal = invoice.subtotal ?? 0;
    const taxAmount = invoice.taxAmount ?? 0;

    // Initialize currency group
    if (!currencySummary[currency]) {
      currencySummary[currency] = {
        currency,
        invoiceCount: 0,
        totalSubtotal: 0,
        totalTax: 0,
        totalInvoiceValue: 0,
        averageInvoiceValue: 0,
      };
    }

    // Update currency group
    const currentCurrency = currencySummary[currency];

    currentCurrency.invoiceCount += 1;
    currentCurrency.totalSubtotal += subtotal;
    currentCurrency.totalTax += taxAmount;
    currentCurrency.totalInvoiceValue += totalAmount;

    // Initialize supplier group
    const supplierKey = `${currency}:${supplierName}`;

    if (!supplierSummary[supplierKey]) {
      supplierSummary[supplierKey] = {
        supplierName,
        currency,
        invoiceCount: 0,
        totalInvoiceValue: 0,
      };
    }

    // Update supplier group
    const currentSupplier = supplierSummary[supplierKey];

    currentSupplier.invoiceCount += 1;
    currentSupplier.totalInvoiceValue += totalAmount;
  }

  // 5. Calculate average invoice value
  for (const currency of Object.values(currencySummary)) {
    currency.averageInvoiceValue =
      currency.invoiceCount > 0
        ? currency.totalInvoiceValue / currency.invoiceCount
        : 0;
  }

  // 6. Sort suppliers by spending within their currency groups
  const topSuppliers = Object.values(supplierSummary)
    .sort((a, b) => b.totalInvoiceValue - a.totalInvoiceValue)
    .slice(0, 10);

  // 7. Return financial analytics
  return {
    summary: {
      totalInvoices: invoices.length,
    },

    currencySummary: Object.values(currencySummary),

    topSuppliers,
  };
}

export async function getTrendsAnalytics(
  organizationId: string,
  filters: AnalyticsDateFilter,
) {
  const { groupBy } = filters;

  const { startDate, exclusiveEndDate } = getAnalyticsDateRange(filters);
  // Default grouping
  const interval = groupBy ?? "month";

  // Build date conditions
  const startCondition = startDate
    ? Prisma.sql`AND "createdAt" >= ${startDate}`
    : Prisma.empty;

  const endCondition = exclusiveEndDate
    ? Prisma.sql`AND "createdAt" < ${exclusiveEndDate}`
    : Prisma.empty;

  // 1. Document upload trends
  const documentTrends = await prisma.$queryRaw<
    Array<{ period: Date; count: bigint }>
  >`
    SELECT
      DATE_TRUNC(${interval}, "createdAt") AS period,
      COUNT(*) AS count
    FROM "Document"
    WHERE "organizationId" = ${organizationId}
      AND "deletedAt" IS NULL
    ${startCondition}
    ${endCondition}
    GROUP BY period
    ORDER BY period ASC
  `;

  // 2. Processing trends
  const processingTrends = await prisma.$queryRaw<
    Array<{
      period: Date;
      status: string;
      count: bigint;
    }>
  >`
    SELECT
      DATE_TRUNC(${interval}, "createdAt") AS period,
      status,
      COUNT(*) AS count
    FROM "DocumentProcessingStep"
    WHERE "organizationId" = ${organizationId}
      AND "documentId" IN (SELECT id FROM "Document" WHERE "organizationId" = ${organizationId} AND "deletedAt" IS NULL)
    ${startCondition}
    ${endCondition}
    GROUP BY period, status
    ORDER BY period ASC
  `;

  // 3. Review trends
  const reviewTrends = await prisma.$queryRaw<
    Array<{
      period: Date;
      decision: string;
      count: bigint;
    }>
  >`
    SELECT
      DATE_TRUNC(${interval}, "createdAt") AS period,
      decision,
      COUNT(*) AS count
    FROM "ReviewTask"
    WHERE "organizationId" = ${organizationId}
      AND status = 'RESOLVED'
      AND "documentId" IN (SELECT id FROM "Document" WHERE "organizationId" = ${organizationId} AND "deletedAt" IS NULL)
    ${startCondition}
    ${endCondition}
    GROUP BY period, decision
    ORDER BY period ASC
  `;

  // 4. Financial trends
  const financialStartCondition = startDate
    ? Prisma.sql`AND d."createdAt" >= ${startDate}`
    : Prisma.empty;

  const financialEndCondition = exclusiveEndDate
    ? Prisma.sql`AND d."createdAt" < ${exclusiveEndDate}`
    : Prisma.empty;

  const financialTrends = await prisma.$queryRaw<
    Array<{
      period: Date;
      currency: string;
      totalValue: number;
      invoiceCount: bigint;
    }>
  >`
    SELECT
      DATE_TRUNC(${interval}, d."createdAt") AS period,
      COALESCE(i.currency, 'UNKNOWN') AS currency,
      COALESCE(SUM(i."totalAmount"), 0) AS "totalValue",
      COUNT(i.id) AS "invoiceCount"
    FROM "Invoice" i
    INNER JOIN "Document" d
      ON d.id = i."documentId"
    WHERE d."organizationId" = ${organizationId}
      AND d."deletedAt" IS NULL
    ${financialStartCondition}
    ${financialEndCondition}
    GROUP BY period, i.currency
    ORDER BY period ASC
  `;

  // 5. Convert BigInt values into JavaScript numbers
  const documents = documentTrends.map((item) => ({
    period: item.period,
    count: Number(item.count),
  }));

  const processing = processingTrends.map((item) => ({
    period: item.period,
    status: item.status,
    count: Number(item.count),
  }));

  const reviews = reviewTrends.map((item) => ({
    period: item.period,
    decision: item.decision,
    count: Number(item.count),
  }));

  const financial = financialTrends.map((item) => ({
    period: item.period,
    currency: item.currency ?? "UNKNOWN",
    totalValue: Number(item.totalValue),
    invoiceCount: Number(item.invoiceCount),
  }));

  return {
    groupBy: interval,

    documents,

    processing,

    reviews,

    financial,
  };
}

export async function getReviewAnalytics(
  organizationId: string,
  filters: AnalyticsDateFilter,
) {
  const dateFilter = {
    ...buildAnalyticsDateWhere(filters),
    organizationId,
    document: { deletedAt: null },
  };

  // 2. Execute independent queries concurrently
  const [
    totalReviews,
    pendingReviews,
    inProgressReviews,
    resolvedReviews,
    approvedReviews,
    rejectedReviews,
    correctionReviews,
    reasonStats,
    resolvedReviewRecords,
  ] = await Promise.all([
    // Total review tasks
    prisma.reviewTask.count({
      where: dateFilter,
    }),

    // Pending reviews
    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        status: "PENDING",
      },
    }),

    // In-progress reviews
    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        status: "IN_PROGRESS",
      },
    }),

    // Resolved reviews
    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        status: "RESOLVED",
      },
    }),

    // Approved reviews
    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        status: "RESOLVED",
        decision: "APPROVE",
      },
    }),

    // Rejected reviews
    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        status: "RESOLVED",
        decision: "REJECT",
      },
    }),

    // Correction-requested reviews
    prisma.reviewTask.count({
      where: {
        ...dateFilter,
        status: "RESOLVED",
        decision: "CORRECT",
      },
    }),

    // Group reviews by reason code
    prisma.reviewTask.groupBy({
      by: ["reasonCode"],
      where: dateFilter,
      _count: {
        _all: true,
      },
    }),

    // Fetch resolved reviews for resolution-time calculation
    prisma.reviewTask.findMany({
      where: {
        ...dateFilter,
        status: "RESOLVED",
        resolvedAt: {
          not: null,
        },
      },
      select: {
        createdAt: true,
        resolvedAt: true,
      },
    }),
  ]);

  // 3. Calculate average resolution time
  let totalResolutionTimeMs = 0;

  for (const review of resolvedReviewRecords) {
    if (review.resolvedAt) {
      const resolutionTime =
        review.resolvedAt.getTime() - review.createdAt.getTime();

      totalResolutionTimeMs += resolutionTime;
    }
  }

  const averageResolutionTimeMs =
    resolvedReviewRecords.length > 0
      ? totalResolutionTimeMs / resolvedReviewRecords.length
      : 0;

  // Convert milliseconds into hours
  const averageResolutionTimeHours = Number(
    (averageResolutionTimeMs / (1000 * 60 * 60)).toFixed(2),
  );

  // 4. Calculate approval rate
  const approvalRate =
    resolvedReviews > 0
      ? Number(((approvedReviews / resolvedReviews) * 100).toFixed(2))
      : 0;

  // 5. Format reason distribution
  const reasonDistribution = reasonStats.map((item) => ({
    reasonCode: item.reasonCode,
    count: item._count._all,
  }));

  // 6. Return analytics
  return {
    summary: {
      totalReviews,
      pending: pendingReviews,
      inProgress: inProgressReviews,
      resolved: resolvedReviews,
      approved: approvedReviews,
      rejected: rejectedReviews,
      correctionRequested: correctionReviews,
      approvalRate,
      averageResolutionTimeHours,
    },

    reasonDistribution,
  };
}
