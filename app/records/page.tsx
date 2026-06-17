"use client";

import { useEffect, useMemo, useState } from "react";

type RecordItem = {
  itemName: string;
  category?: string;
  qty: number;
  marketPrice?: number;
  actualPrice?: number | null;
  sold?: boolean;
  total: number;
};

type IncomeRecord = {
  id: number;
  accessCode?: string | null;
  adminUser?: string | null;
  ownerUserId?: number | null;
  ownerUsername?: string | null;
  ownerNickname?: string | null;
  createdByAdminId?: number | null;
  createdByAdminName?: string | null;
  serverName?: string;
  activityName?: string;
  totalIncome: number;
  createdAt: string;
  items: RecordItem[];
};

type PeriodKey = "all" | "today" | "week" | "month" | "year";

function readJson(key: string, fallback: any) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function isAdmin(user: any) {
  return user && (user.role === "superadmin" || user.role === "admin");
}

function codeEqual(a: any, b: any) {
  return String(a || "").trim().toUpperCase() === String(b || "").trim().toUpperCase();
}

function getRecordOwner(record: IncomeRecord, users: any[], passcodes: any[]) {
  if (record.ownerUserId) {
    const user = users.find(item => item.id === record.ownerUserId);
    if (user) return user;
  }

  if (record.accessCode) {
    const pass = passcodes.find(item =>
      codeEqual(item.code || item.passcode || item.key, record.accessCode)
    );

    if (pass?.userId) {
      const user = users.find(item => item.id === pass.userId);
      if (user) return user;
    }
  }

  if (record.ownerUsername) {
    const user = users.find(
      item => item.username === record.ownerUsername || item.account === record.ownerUsername
    );
    if (user) return user;
  }

  if (record.adminUser) {
    const user = users.find(
      item => item.username === record.adminUser || item.account === record.adminUser
    );
    if (user) return user;
  }

  return null;
}

function toDate(value: any) {
  if (!value) return null;

  const date = new Date(String(value));

  if (!Number.isNaN(date.getTime())) return date;

  return null;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeek(date: Date) {
  const d = startOfDay(date);
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - day + 1);
  return d;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function startOfYear(date: Date) {
  return new Date(date.getFullYear(), 0, 1);
}

function getPeriodStart(period: PeriodKey) {
  const now = new Date();

  if (period === "today") return startOfDay(now);
  if (period === "week") return startOfWeek(now);
  if (period === "month") return startOfMonth(now);
  if (period === "year") return startOfYear(now);

  return null;
}

function periodLabel(period: PeriodKey) {
  if (period === "today") return "今日收益记录";
  if (period === "week") return "本周收益记录";
  if (period === "month") return "本月收益记录";
  if (period === "year") return "本年收益记录";
  return "全部收益记录";
}

function inPeriod(record: IncomeRecord, period: PeriodKey) {
  if (period === "all") return true;

  const start = getPeriodStart(period);
  const date = toDate(record.createdAt);

  if (!start || !date) return false;

  return date >= start;
}

export default function RecordsPage() {
  const [records, setRecords] = useState<IncomeRecord[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [passcodes, setPasscodes] = useState<any[]>([]);
  const [currentAdmin, setCurrentAdmin] = useState<any>(null);
  const [currentAccess, setCurrentAccess] = useState<any>(null);
  const [serverFilter, setServerFilter] = useState("全部区服");
  const [keyword, setKeyword] = useState("");
  const [period, setPeriod] = useState<PeriodKey>("all");

  useEffect(() => {
    setRecords(readJson("mhxy_calculator_records", []));
    setUsers(readJson("mhxy_users", []));
    setPasscodes(readJson("mhxy_passcodes", []));
    setCurrentAdmin(
      readJson("mhxy_current_admin", null) || readJson("mhxy_current_user", null)
    );
    setCurrentAccess(readJson("mhxy_current_access", null));
  }, []);

  const isAdminViewer = isAdmin(currentAdmin);

  // 管理员和超级管理员显示账号/口令；普通用户和口令用户隐藏账号/口令
  const showSensitiveColumns = isAdminViewer;

  const visibleRecords = useMemo(() => {
    const admin = isAdmin(currentAdmin) ? currentAdmin : null;
    const isSuperAdmin = admin?.role === "superadmin";

    return records.filter(record => {
      const owner = getRecordOwner(record, users, passcodes);

      if (admin) {
        if (isSuperAdmin) return true;

        const createdByMe =
          owner?.createdByAdminId === admin.id ||
          record.createdByAdminId === admin.id;

        const passByMe =
          record.accessCode &&
          passcodes.some(pass => {
            const codeMatched = codeEqual(pass.code || pass.passcode || pass.key, record.accessCode);
            return codeMatched && pass.createdByAdminId === admin.id;
          });

        const selfRecord =
          owner?.id === admin.id ||
          record.ownerUserId === admin.id ||
          record.adminUser === admin.username ||
          record.adminUser === admin.account;

        return createdByMe || passByMe || selfRecord;
      }

      if (currentAccess?.code) {
        return codeEqual(record.accessCode, currentAccess.code);
      }

      return false;
    });
  }, [records, users, passcodes, currentAdmin, currentAccess]);

  const filtered = useMemo(() => {
    const key = keyword.trim().toLowerCase();

    return visibleRecords.filter(record => {
      const owner = getRecordOwner(record, users, passcodes);

      const serverOk =
        serverFilter === "全部区服" ||
        (record.serverName || "天府之国") === serverFilter;

      const keywordOk =
        !key ||
        String(owner?.nickname || record.ownerNickname || "").toLowerCase().includes(key) ||
        String(record.activityName || "").toLowerCase().includes(key) ||
        (showSensitiveColumns &&
          (
            String(owner?.username || owner?.account || record.ownerUsername || "").toLowerCase().includes(key) ||
            String(record.accessCode || "").toLowerCase().includes(key)
          ));

      const periodOk = inPeriod(record, period);

      return serverOk && keywordOk && periodOk;
    });
  }, [visibleRecords, serverFilter, keyword, users, passcodes, showSensitiveColumns, period]);

  const servers = Array.from(
    new Set(visibleRecords.map(record => record.serverName || "天府之国"))
  );

  const periodStats = useMemo(() => {
    const keys: PeriodKey[] = ["all", "today", "week", "month", "year"];

    return keys.reduce((acc, key) => {
      const list = visibleRecords.filter(record => inPeriod(record, key));
      acc[key] = {
        count: list.length,
        total: list.reduce((sum, record) => sum + Number(record.totalIncome || 0), 0),
      };
      return acc;
    }, {} as Record<PeriodKey, { count: number; total: number }>);
  }, [visibleRecords]);

  const total = filtered.reduce((sum, record) => sum + Number(record.totalIncome || 0), 0);

  function deleteRecord(id: number) {
    if (!confirm("确定删除这条收益记录吗？")) return;

    const next = records.filter(record => record.id !== id);
    setRecords(next);
    localStorage.setItem("mhxy_calculator_records", JSON.stringify(next));
  }

  function clearVisibleRecords() {
    if (!confirm(`确定清空「${periodLabel(period)}」当前可见记录吗？`)) return;

    const visibleIds = new Set(filtered.map(record => record.id));
    const next = records.filter(record => !visibleIds.has(record.id));

    setRecords(next);
    localStorage.setItem("mhxy_calculator_records", JSON.stringify(next));
  }

  const navItems: { key: PeriodKey; label: string }[] = [
    { key: "all", label: "全部记录" },
    { key: "today", label: "今日收益" },
    { key: "week", label: "本周收益" },
    { key: "month", label: "本月收益" },
    { key: "year", label: "本年收益" },
  ];

  return (
    <main className="admin-shell">
      <aside className="admin-side">
        <h2>收益记录</h2>

        <p style={{ color: "#cbd5e1" }}>
          当前身份：
          {currentAdmin?.role === "superadmin"
            ? "超级管理员"
            : currentAdmin?.role === "admin"
            ? "管理员"
            : "口令用户"}
        </p>

        <div className="admin-nav">
          {navItems.map(item => (
            <button
              key={item.key}
              className={period === item.key ? "btn" : "btn secondary"}
              onClick={() => setPeriod(item.key)}
            >
              {item.label}
              <span style={{ display: "block", fontSize: 12, opacity: 0.85 }}>
                {periodStats[item.key]?.count || 0} 条 / {(periodStats[item.key]?.total || 0).toFixed(0)} 万
              </span>
            </button>
          ))}
        </div>
      </aside>

      <section className="admin-main">
        <div className="card">
          <h1>{periodLabel(period)}</h1>
          <p className="muted">
            超级管理员可查看全部记录；管理员只能查看自己开设账号或自己生成口令用户的记录；口令用户和普通用户只能查看自己的记录。
          </p>

          <div className="grid" style={{ marginTop: 16 }}>
            <select value={serverFilter} onChange={e => setServerFilter(e.target.value)}>
              <option value="全部区服">全部区服</option>
              {servers.map(server => (
                <option key={server} value={server}>
                  {server}
                </option>
              ))}
            </select>

            <input
              className="input"
              placeholder={showSensitiveColumns ? "搜索昵称 / 账号 / 口令 / 活动" : "搜索昵称 / 活动"}
              value={keyword}
              onChange={e => setKeyword(e.target.value)}
            />

            <button className="btn danger" onClick={clearVisibleRecords}>
              清空当前时间段记录
            </button>
          </div>
        </div>

        <div className="grid" style={{ marginTop: 24 }}>
          <div className="card">
            <div className="muted">当前时间段</div>
            <h2>{periodLabel(period)}</h2>
          </div>

          <div className="card">
            <div className="muted">记录数量</div>
            <h2>{filtered.length}</h2>
          </div>

          <div className="card">
            <div className="muted">收益合计</div>
            <h2>{total.toFixed(0)} 万</h2>
          </div>
        </div>

        <div className="card" style={{ marginTop: 24 }}>
          <h2>记录列表</h2>

          {filtered.length === 0 ? (
            <p className="muted">当前时间段暂无可见收益记录。</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>区服</th>
                    <th>昵称</th>
                    {showSensitiveColumns && <th>账号</th>}
                    {showSensitiveColumns && <th>口令</th>}
                    <th>来源</th>
                    <th>收益</th>
                    <th>明细</th>
                    <th>操作</th>
                  </tr>
                </thead>

                <tbody>
                  {filtered.map(record => {
                    const owner = getRecordOwner(record, users, passcodes);
                    const nickname =
                      owner?.nickname ||
                      record.ownerNickname ||
                      record.adminUser ||
                      "未知用户";

                    const account =
                      owner?.username ||
                      owner?.account ||
                      record.ownerUsername ||
                      record.adminUser ||
                      "-";

                    return (
                      <tr key={record.id}>
                        <td>{record.createdAt}</td>
                        <td>{record.serverName || "天府之国"}</td>
                        <td>
                          <strong>{nickname}</strong>
                        </td>
                        {showSensitiveColumns && <td>{account}</td>}
                        {showSensitiveColumns && <td>{record.accessCode || "-"}</td>}
                        <td>{record.activityName || "-"}</td>
                        <td>{Number(record.totalIncome || 0).toFixed(0)} 万</td>
                        <td>
                          {(record.items || []).map((item, index) => (
                            <div key={index}>
                              {item.itemName} × {item.qty} = {Number(item.total || 0).toFixed(0)} 万
                            </div>
                          ))}
                        </td>
                        <td>
                          <button className="btn danger" onClick={() => deleteRecord(record.id)}>
                            删除
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
