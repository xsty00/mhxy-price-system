import { NextResponse } from "next/server";
import { db, ensureAppStateTable } from "../../../lib/db";

const ALLOWED_KEYS = new Set([
  "mhxy_servers",
  "mhxy_categories",
  "mhxy_items",
  "mhxy_users",
  "mhxy_passcodes",
  "mhxy_operation_logs",
  "mhxy_visit_logs",
  "mhxy_price_history",
  "mhxy_calculator_records",
]);

function safeJsonParse(value: any) {
  try {
    return JSON.parse(String(value));
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    await ensureAppStateTable();
    const [rows] = await db.query<any[]>("SELECT state_key, state_value FROM app_state");
    const data: Record<string, any> = {};
    for (const row of rows) {
      if (ALLOWED_KEYS.has(row.state_key)) {
        data[row.state_key] = safeJsonParse(row.state_value);
      }
    }
    return NextResponse.json({ ok: true, data });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: error?.message || "state get failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureAppStateTable();
    const body = await req.json();
    const payload: Record<string, any> = body?.data || {};
    const entries = Object.entries(payload).filter(([key]) => ALLOWED_KEYS.has(key));

    for (const [key, value] of entries) {
      await db.query(
        `INSERT INTO app_state (state_key, state_value)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE state_value = VALUES(state_value), updated_at = CURRENT_TIMESTAMP`,
        [key, JSON.stringify(value ?? null)]
      );
    }

    return NextResponse.json({ ok: true, saved: entries.length });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: error?.message || "state save failed" }, { status: 500 });
  }
}
