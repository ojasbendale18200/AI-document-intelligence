import prisma from "../config/prisma.js";
import { getOverviewAnalytics } from "./analytics.service.js";

async function testAnalytics() {
  try {
    const result = await getOverviewAnalytics(
      "00000000-0000-0000-0000-000000000001",
      {
        groupBy: "month",
      },
    );

    console.log("Analytics Result:", JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("Analytics test failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

testAnalytics();
