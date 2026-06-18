import { NextRequest, NextResponse } from "next/server";
import { ensureStateTable, getPool } from "../../../lib/mysql";

const EMPTY_STATE = {
  servers: ["天府之国"],
  categories: [],
  items: [],
  users: [],
  passcodes: [],
  operationLogs: [],
  visitLogs: [],
  priceHistory: [],
  calculatorRecords: [],
};

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureStateTable();
    const [rows] = await getPool().query<any[]>("SELECT data FROM app_state WHERE id = 1 LIMIT 1");
    const data = rows?.[0]?.data;
    return NextResponse.json({ ok: true, data: data || EMPTY_STATE });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: error?.message || "state get failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = body?.data || EMPTY_STATE;
    await ensureStateTable();
    await getPool().query(
      `INSERT INTO app_state (id, data) VALUES (1, CAST(? AS JSON))
       ON DUPLICATE KEY UPDATE data = CAST(VALUES(data) AS JSON), updated_at = CURRENT_TIMESTAMP`,
      [JSON.stringify(data)]
    );
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: error?.message || "state save failed" }, { status: 500 });
  }
}
