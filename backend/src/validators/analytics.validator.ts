import { z } from "zod";

export const analyticsDateFilterSchema = z
  .object({
    startDate: z.coerce.date().optional(),

    endDate: z.coerce.date().optional(),

    groupBy: z.enum(["day", "week", "month"]).default("month"),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate <= data.endDate;
      }

      return true;
    },
    {
      message: "startDate must be before or equal to endDate",
      path: ["startDate"],
    },
  );

export type AnalyticsDateFilter = z.infer<typeof analyticsDateFilterSchema>;
