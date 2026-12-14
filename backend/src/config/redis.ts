import type { ConnectionOptions } from "bullmq";

const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";

export function getBullMQConnectionOptions(): ConnectionOptions {
  const url = new URL(REDIS_URL);

  const port = url.port ? Number(url.port) : 6379;
  const dbPath = url.pathname?.replace(/^\//, "");
  const db = dbPath ? Number(dbPath) : 0;

  return {
    host: url.hostname || "127.0.0.1",
    port: Number.isFinite(port) ? port : 6379,
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(Number.isFinite(db) && db > 0 ? { db } : {}),
    ...(url.protocol === "rediss:" ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}
