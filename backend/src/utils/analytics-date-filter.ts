import type { AnalyticsDateFilter } from "../validators/analytics.validator.js";

export function getAnalyticsDateRange(filters: AnalyticsDateFilter) {
  const { startDate, endDate } = filters;

  let exclusiveEndDate: Date | undefined;

  if (endDate) {
    exclusiveEndDate = new Date(endDate);

    // If the supplied date is at midnight,
    // treat it as a date-only filter and include the entire day.
    const isDateOnly =
      endDate.getUTCHours() === 0 &&
      endDate.getUTCMinutes() === 0 &&
      endDate.getUTCSeconds() === 0 &&
      endDate.getUTCMilliseconds() === 0;

    if (isDateOnly) {
      exclusiveEndDate.setUTCDate(exclusiveEndDate.getUTCDate() + 1);
    } else {
      // For timestamp filters, include the supplied instant.
      exclusiveEndDate.setUTCMilliseconds(
        exclusiveEndDate.getUTCMilliseconds() + 1,
      );
    }
  }

  return {
    startDate,
    exclusiveEndDate,
  };
}

export function buildAnalyticsDateWhere(
  filters: AnalyticsDateFilter,
): { createdAt?: { gte?: Date; lt?: Date } } {
  const { startDate, exclusiveEndDate } = getAnalyticsDateRange(filters);

  if (!startDate && !exclusiveEndDate) {
    return {};
  }

  return {
    createdAt: {
      ...(startDate && { gte: startDate }),
      ...(exclusiveEndDate && { lt: exclusiveEndDate }),
    },
  };
}
