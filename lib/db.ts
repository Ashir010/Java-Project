import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import type { ExecuteValues } from "mysql2";

declare global {
  var internshipPortalPool: Pool | undefined;
}

function createPool(): Pool {
  const uri = process.env.DATABASE_URL;
  if (!uri) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const parsed = new URL(uri);
  return mysql.createPool({
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ""),
    connectionLimit: 3,
    waitForConnections: true,
    queueLimit: 0,
    enableKeepAlive: true,
    ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: true } : undefined,
  });
}

export function getPool(): Pool {
  globalThis.internshipPortalPool ??= createPool();
  return globalThis.internshipPortalPool;
}

export async function queryRows<T extends RowDataPacket>(
  sql: string,
  values: ExecuteValues[] = [],
): Promise<T[]> {
  const [rows] = await getPool().execute<T[]>(sql, values);
  return rows;
}
