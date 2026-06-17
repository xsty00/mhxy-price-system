import mysql from "mysql2/promise";

const host = process.env.DB_HOST;
const user = process.env.DB_USER || "root";
const password = process.env.DB_PASSWORD;
const database = process.env.DB_NAME || "mhxy";
const port = Number(process.env.DB_PORT || 3306);

if (!host || !password) {
  console.warn("[DB] 请在服务器 .env.local 中配置 DB_HOST / DB_PASSWORD / DB_PORT / DB_USER / DB_NAME");
}

export const db = mysql.createPool({
  host,
  user,
  password,
  database,
  port,
  waitForConnections: true,
  connectionLimit: 10,
  charset: "utf8mb4",
});

export async function ensureAppStateTable() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS app_state (
      state_key VARCHAR(100) PRIMARY KEY,
      state_value LONGTEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
  `);
}
