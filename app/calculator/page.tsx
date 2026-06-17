"use client";

import { useEffect, useMemo, useState } from "react";

type Item = {
  id: number;
  name: string;
  category: string;
  serverName: string;
  merchantBuy: number;
  merchantSell: number;
};

type Row = {
  itemId: number;
  qty: number;
  actualPrice: string;
  sold: boolean;
};

const activities = [
  { id: 1, name: "抓鬼" },
  { id: 2, name: "副本" },
  { id: 3, name: "活动" },
];

function isAdmin(user: any) {
  return user && (user.role === "superadmin" || user.role === "admin");
}

function codeEqual(a: any, b: any) {
  return String(a || "").trim().toUpperCase() === String(b || "").trim().toUpperCase();
}

export default function CalculatorPage() {
  const [activityId, setActivityId] = useState(1);
  const [items, setItems] = useState<Item[]>([]);
  const [servers, setServers] = useState<string[]>([]);
  const [activeServer, setActiveServer] = useState("天府之国");
  const [category, setCategory] = useState("");
  const [rows, setRows] = useState<Row[]>([]);

  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseRemark, setExpenseRemark] = useState("");

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("mhxy_current_user") || "null");
    const admin = JSON.parse(localStorage.getItem("mhxy_current_admin") || "null");
    const currentUser = isAdmin(admin) ? admin : user;
    const access = JSON.parse(localStorage.getItem("mhxy_current_access") || "null");
    const allServers = JSON.parse(localStorage.getItem("mhxy_servers") || '["天府之国"]');

    let allowed = allServers;

    if (!isAdmin(currentUser)) {
      allowed = access?.serverNames || ["天府之国"];
    } else if (currentUser.role === "admin") {
      allowed = currentUser.serverNames || ["天府之国"];
    }

    setServers(allowed);

    const stored = localStorage.getItem("mhxy_active_server") || allowed[0] || "天府之国";
    const finalServer = allowed.includes(stored) ? stored : allowed[0] || "天府之国";

    setActiveServer(finalServer);

    const saved = localStorage.getItem("mhxy_items");
    if (saved) {
      const parsed = JSON.parse(saved).map((item: any) => ({
        ...item,
        serverName: item.serverName || "天府之国",
        merchantBuy: Number(item.merchantBuy || 0),
        merchantSell: Number(item.merchantSell || 0),
      }));
      setItems(parsed);
      setCategory(parsed.find((item: Item) => item.serverName === finalServer)?.category || "");
    }
  }, []);

  function changeServer(server: string) {
    if (!servers.includes(server)) return alert("你没有该区服权限");
    setActiveServer(server);
    localStorage.setItem("mhxy_active_server", server);
    setRows([]);
    setCategory(items.find(item => item.serverName === server)?.category || "");
  }

  const currentItems = items.filter(item => item.serverName === activeServer);
  const categories = Array.from(new Set(currentItems.map(item => item.category)));
  const filtered = category ? currentItems.filter(item => item.category === category) : currentItems;

  function toggle(id: number) {
    rows.some(row => row.itemId === id)
      ? setRows(rows.filter(row => row.itemId !== id))
      : setRows([...rows, { itemId: id, qty: 1, actualPrice: "", sold: false }]);
  }

  function update(index: number, patch: Partial<Row>) {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  const result = useMemo(() => {
    return rows
      .map(row => {
        const item = items.find(item => item.id === row.itemId);
        if (!item) return null;
        const price = row.actualPrice ? Number(row.actualPrice) : item.merchantSell;
        return {
          ...row,
          item,
          price,
          total: Number(row.qty || 0) * Number(price || 0),
        };
      })
      .filter(Boolean) as Array<Row & { item: Item; price: number; total: number }>;
  }, [rows, items]);

  const total = result.reduce((sum, row) => sum + row.total, 0);
  const act = activities.find(item => item.id === activityId);

  function getOwnerInfo() {
    const access = JSON.parse(localStorage.getItem("mhxy_current_access") || "null");
    const admin = JSON.parse(localStorage.getItem("mhxy_current_admin") || "null");
    const user = JSON.parse(localStorage.getItem("mhxy_current_user") || "null");
    const currentAdmin = isAdmin(admin) ? admin : user;
    const users = JSON.parse(localStorage.getItem("mhxy_users") || "[]");
    const passcodes = JSON.parse(localStorage.getItem("mhxy_passcodes") || "[]");

    let ownerUser: any = null;
    let createdByAdminId: number | null = null;
    let createdByAdminName: string | null = null;

    if (access?.code) {
      const pass = passcodes.find((item: any) =>
        codeEqual(item.code || item.passcode || item.key, access.code)
      );

      if (pass?.userId) {
        ownerUser = users.find((item: any) => item.id === pass.userId) || null;
      }

      createdByAdminId = pass?.createdByAdminId || ownerUser?.createdByAdminId || null;
      createdByAdminName = pass?.createdByAdminName || ownerUser?.createdByAdminName || null;
    } else if (isAdmin(currentAdmin)) {
      ownerUser = users.find((item: any) => item.id === currentAdmin.id) || currentAdmin;
      createdByAdminId = currentAdmin.role === "admin" ? currentAdmin.id : null;
      createdByAdminName = currentAdmin.role === "admin" ? currentAdmin.nickname || currentAdmin.username : null;
    }

    return {
      access,
      currentAdmin,
      ownerUser,
      createdByAdminId,
      createdByAdminName,
    };
  }

  function save() {
    const { access, currentAdmin, ownerUser, createdByAdminId, createdByAdminName } = getOwnerInfo();

    if (!access && !isAdmin(currentAdmin)) {
      return alert("请先输入访问口令");
    }

    if (result.length === 0) return alert("请先添加物品");

    const records = JSON.parse(localStorage.getItem("mhxy_calculator_records") || "[]");

    const record = {
      id: Date.now(),
      type: "income",
      accessCode: access?.code || null,
      adminUser: currentAdmin?.username || currentAdmin?.account || null,
      ownerUserId: ownerUser?.id || currentAdmin?.id || null,
      ownerUsername: ownerUser?.username || ownerUser?.account || currentAdmin?.username || null,
      ownerNickname: ownerUser?.nickname || currentAdmin?.nickname || null,
      createdByAdminId,
      createdByAdminName,
      serverName: activeServer,
      activityName: act?.name || "",
      totalIncome: total,
      createdAt: new Date().toLocaleString(),
      items: result.map(row => ({
        itemName: row.item.name,
        category: row.item.category,
        qty: row.qty,
        marketPrice: row.item.merchantSell,
        actualPrice: row.actualPrice ? Number(row.actualPrice) : null,
        sold: row.sold,
        total: row.total,
      })),
    };

    localStorage.setItem("mhxy_calculator_records", JSON.stringify([record, ...records]));
    alert("计算记录已保存，同事们辛苦了！！");
    setRows([]);
  }

  function saveExpense() {
    const amount = Number(expenseAmount || 0);

    if (!amount || amount <= 0) {
      return alert("请输入大于 0 的支出金额");
    }

    const { access, currentAdmin, ownerUser, createdByAdminId, createdByAdminName } = getOwnerInfo();

    if (!access && !isAdmin(currentAdmin)) {
      return alert("请先输入访问口令");
    }

    const records = JSON.parse(localStorage.getItem("mhxy_calculator_records") || "[]");

    const record = {
      id: Date.now(),
      type: "expense",
      accessCode: access?.code || null,
      adminUser: currentAdmin?.username || currentAdmin?.account || null,
      ownerUserId: ownerUser?.id || currentAdmin?.id || null,
      ownerUsername: ownerUser?.username || ownerUser?.account || currentAdmin?.username || null,
      ownerNickname: ownerUser?.nickname || currentAdmin?.nickname || null,
      createdByAdminId,
      createdByAdminName,
      serverName: activeServer,
      activityName: expenseRemark.trim() ? `支出：${expenseRemark.trim()}` : "支出扣除",
      totalIncome: -Math.abs(amount),
      createdAt: new Date().toLocaleString(),
      items: [
        {
          itemName: expenseRemark.trim() || "支出扣除",
          category: "支出",
          qty: 1,
          marketPrice: -Math.abs(amount),
          actualPrice: -Math.abs(amount),
          sold: true,
          total: -Math.abs(amount),
        },
      ],
    };

    localStorage.setItem("mhxy_calculator_records", JSON.stringify([record, ...records]));
    alert(`支出已保存：-${Math.abs(amount)} 万`);
    setExpenseAmount("");
    setExpenseRemark("");
  }

  return (
    <main className="container" style={{ paddingTop: 32 }}>
      <div className="card">
        <h1>收益计算器 · {activeServer}</h1>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
          {servers.map(server => (
            <button
              key={server}
              className={activeServer === server ? "btn" : "btn secondary"}
              onClick={() => changeServer(server)}
            >
              {server}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 24 }}>
          <h3>收益来源</h3>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {activities.map(item => (
              <button
                key={item.id}
                className={activityId === item.id ? "btn" : "btn secondary"}
                onClick={() => setActivityId(item.id)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 24 }}>
          <h3>产出分类</h3>
          {categories.length === 0 ? (
            <p className="muted">当前区服暂无分类。</p>
          ) : (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {categories.map(item => (
                <button
                  key={item}
                  className={category === item ? "btn" : "btn secondary"}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ marginTop: 24 }}>
          <h3>点选产出物品</h3>
          {filtered.length === 0 ? (
            <p className="muted">当前分类暂无物品。</p>
          ) : (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {filtered.map(item => (
                <button
                  key={item.id}
                  className={rows.some(row => row.itemId === item.id) ? "btn" : "btn secondary"}
                  onClick={() => toggle(item.id)}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ marginTop: 24 }}>
          <div className="form-row" style={{ fontWeight: 700 }}>
            <div>物品</div>
            <div>数量</div>
            <div>参考价</div>
            <div>实际卖出价</div>
          </div>

          {result.length === 0 && (
            <div className="card" style={{ marginTop: 12 }}>
              <p className="muted">还没有添加物品。</p>
            </div>
          )}

          {result.map((row, index) => (
            <div className="form-row" key={row.itemId}>
              <div>
                <strong>{row.item.name}</strong>
                <div className="muted">{row.item.category}</div>
              </div>

              <input
                className="input"
                type="number"
                min="0"
                value={row.qty}
                onChange={e => update(index, { qty: Number(e.target.value) })}
              />

              <div>{row.item.merchantSell}万</div>

              <div>
                <input
                  className="input"
                  type="number"
                  min="0"
                  placeholder="可不填"
                  value={row.actualPrice}
                  onChange={e => update(index, { actualPrice: e.target.value })}
                />

                <label className="muted" style={{ display: "flex", gap: 6, marginTop: 6 }}>
                  <input
                    type="checkbox"
                    checked={row.sold}
                    onChange={e => update(index, { sold: e.target.checked })}
                  />
                  已卖出
                </label>
              </div>
            </div>
          ))}
        </div>

        <div className="total-box">
          <div>预计本次总收益</div>
          <strong>{total.toFixed(0)} 万</strong>
          <p style={{ marginBottom: 0 }}>收益来源：{act?.name}</p>
        </div>

        <div style={{ marginTop: 20, display: "flex", gap: 12 }}>
          <button className="btn" onClick={save}>保存计算记录</button>
          <button className="btn secondary" onClick={() => setRows([])}>清空</button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h2>支出扣除</h2>
        <p className="muted">
          这里填写支出金额，保存后会生成一条负数收益记录，并从当天总收益里扣除。可以为负收益。
        </p>

        <div className="grid">
          <input
            className="input"
            type="number"
            min="0"
            placeholder="支出金额，例如 500"
            value={expenseAmount}
            onChange={e => setExpenseAmount(e.target.value)}
          />

          <input
            className="input"
            placeholder="支出备注，例如 点卡 / 收货亏损 / 杂费"
            value={expenseRemark}
            onChange={e => setExpenseRemark(e.target.value)}
          />

          <button className="btn danger" onClick={saveExpense}>
            保存支出扣除
          </button>
        </div>
      </div>
    </main>
  );
}
