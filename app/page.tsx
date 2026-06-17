"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { trackItemClick } from "./VisitTracker";
import { pullAllStateFromServer } from "./clientState";


function todayCN() {
  return new Date()
    .toLocaleDateString("zh-CN", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
    .replace(/\//g, "-");
}



function sanitizeItemsForHome(list: any[]) {
  return (Array.isArray(list) ? list : [])
    .filter(item => item && item.name !== undefined && item.name !== null)
    .map(item => ({
      ...item,
      name: String(item.name || "").trim(),
      category: String(item.category || "").trim(),
      serverName: String(item.serverName || "天府之国").trim(),
      merchantBuy: Number(item.merchantBuy || 0),
      merchantSell: Number(item.merchantSell || 0),
      updatedAt: String(item.updatedAt || ""),
      sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : 999999,
    }))
    .filter(item => item.name && item.category && item.serverName);
}


function isInvalidPriceItem(item: any) {
  return Number(item.merchantBuy || 0) <= 0 || Number(item.merchantSell || 0) <= 0;
}

function formatItemUpdatedDate(item: any) {
  return item.updatedAt || "暂无";
}


type Item = {
  id: number;
  name: string;
  category: string;
  serverName: string;
  merchantBuy: number;
  merchantSell: number;
  updatedAt?: string;
};

type HistoryRow = {
  id: number;
  itemId: number;
  itemName: string;
  serverName: string;
  category: string;
  merchantBuy: number;
  merchantSell: number;
  date: string;
  time: string;
};

type Period = "day" | "week" | "month" | "year";

function isAdmin(user: any) {
  return user && (user.role === "superadmin" || user.role === "admin");
}

function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function readJson(key: string, fallback: any) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: any) {
  localStorage.setItem(key, JSON.stringify(value));
}

function normalizeItem(item: any): Item {
  return {
    ...item,
    id: Number(item.id),
    serverName: item.serverName || "天府之国",
    category: item.category || "未分类",
    merchantBuy: Number(item.merchantBuy || 0),
    merchantSell: Number(item.merchantSell || 0),
      updatedAt: String(item.updatedAt || ""),
      sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : 999999,
  };
}

function seedPriceHistory(items: Item[]) {
  const history: HistoryRow[] = readJson("mhxy_price_history", []);
  const key = todayKey();

  let changed = false;
  const next = [...history];

  items.forEach(item => {
    const existsToday = next.some(
      row => row.itemId === item.id && row.serverName === item.serverName && row.date === key
    );

    if (!existsToday) {
      next.push({
        id: Date.now() + Math.floor(Math.random() * 1000000),
        itemId: item.id,
        itemName: item.name,
        serverName: item.serverName,
        category: item.category,
        merchantBuy: item.merchantBuy,
        merchantSell: item.merchantSell,
        date: key,
        time: new Date().toLocaleString(),
      });
      changed = true;
    }
  });

  if (changed) writeJson("mhxy_price_history", next);
}

function getPreviousHistory(item: Item, history: HistoryRow[]) {
  const rows = history
    .filter(row => row.itemId === item.id && row.serverName === item.serverName)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const today = todayKey();

  return rows.find(row => row.date < today) || null;
}

function changeInfo(item: Item, history: HistoryRow[]) {
  const previous = getPreviousHistory(item, history);

  if (!previous) {
    return {
      diff: 0,
      percent: 0,
      trend: "flat" as "up" | "down" | "flat",
      previousPrice: item.merchantSell,
    };
  }

  const diff = Number(item.merchantSell || 0) - Number(previous.merchantSell || 0);
  const percent = previous.merchantSell ? (diff / previous.merchantSell) * 100 : 0;

  return {
    diff,
    percent,
    trend: diff > 0 ? "up" as const : diff < 0 ? "down" as const : "flat" as const,
    previousPrice: previous.merchantSell,
  };
}

function periodStart(period: Period) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (period === "day") return d;

  if (period === "week") {
    const day = d.getDay() || 7;
    d.setDate(d.getDate() - day + 1);
    return d;
  }

  if (period === "month") return new Date(now.getFullYear(), now.getMonth(), 1);

  return new Date(now.getFullYear(), 0, 1);
}

function filterHistoryByPeriod(rows: HistoryRow[], period: Period) {
  const start = periodStart(period);

  return rows.filter(row => {
    const date = new Date(row.date);
    return !Number.isNaN(date.getTime()) && date >= start;
  });
}

function buildChartPoints(rows: HistoryRow[], width = 520, height = 180) {
  if (rows.length === 0) return "";

  const values = rows.map(row => Number(row.merchantSell || 0));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  return rows
    .map((row, index) => {
      const x = rows.length === 1 ? width / 2 : (index / (rows.length - 1)) * width;
      const y = height - ((Number(row.merchantSell || 0) - min) / span) * height;
      return `${x},${y}`;
    })
    .join(" ");
}

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [servers, setServers] = useState<string[]>([]);
  const [activeServer, setActiveServer] = useState("天府之国");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>("week");

  useEffect(() => {
    let cancelled = false;
    async function initPageData() {
      await pullAllStateFromServer();
      if (cancelled) return;
    const user = readJson("mhxy_current_user", null);
    const admin = readJson("mhxy_current_admin", null);
    const currentUser = isAdmin(admin) ? admin : user;
    const access = readJson("mhxy_current_access", null);
    const allServers = readJson("mhxy_servers", ["天府之国"]);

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
    localStorage.setItem("mhxy_active_server", finalServer);

    const savedItems = readJson("mhxy_items", []).map(normalizeItem);
    seedPriceHistory(savedItems);

    setItems(savedItems);
    setHistory(readJson("mhxy_price_history", []));

    }
    initPageData();
    return () => { cancelled = true; };
  }, []);

  function changeServer(server: string) {
    if (!servers.includes(server)) return alert("你没有该区服权限");

    setActiveServer(server);
    localStorage.setItem("mhxy_active_server", server);
    setCategory("");
    setExpandedId(null);
  }

  const currentItems = items.filter(item => item.serverName === activeServer);
  const categories = Array.from(new Set(currentItems.map(item => item.category)));

  const filtered = currentItems
    .filter(item => String(item.name || "").toLowerCase().includes(search.toLowerCase()))
    .filter(item => (category ? item.category === category : true));

  const todayGrowthTop = [...currentItems]
    .map(item => ({
      item,
      change: changeInfo(item, history),
    }))
    .sort((a, b) => b.change.diff - a.change.diff)
    .slice(0, 10);

  const todayUpdated = history.filter((row: any) => {
    return row.serverName === activeServer && row.date === todayKey();
  }).length;

  const stats = {
    itemCount: currentItems.length,
    categoryCount: categories.length,
    todayUpdated,
    todayIncome: readJson("mhxy_calculator_records", [])
      .filter((record: any) => {
        const date = new Date(record.createdAt);
        return !Number.isNaN(date.getTime()) && record.serverName === activeServer && todayKey(date) === todayKey();
      })
      .reduce((sum: number, record: any) => sum + Number(record.totalIncome || 0), 0),
  };

  function itemHistory(item: Item) {
    const rows = history
      .filter(row => row.itemId === item.id && row.serverName === item.serverName)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const filteredRows = filterHistoryByPeriod(rows, period);

    if (filteredRows.length === 0 && rows.length > 0) return rows.slice(-1);

    return filteredRows;
  }

  const periodTabs: { key: Period; label: string }[] = [
    { key: "day", label: "日" },
    { key: "week", label: "周" },
    { key: "month", label: "月" },
    { key: "year", label: "年" },
  ];

  return (
    <main className="home-dark">
      <section className="gold-hero compact">
        <div className="container">
          <div className="gold-hero-inner">
            <div>
              <div className="gold-kicker">物价与收益平台</div>
              <h1>志彬刷子宝</h1>
              <p>当前区服：{activeServer}</p>
            </div>

            <div className="gold-actions">
              <Link className="gold-btn" href="/prices">进入物价库</Link>
              <Link className="gold-btn ghost" href="/calculator">收益计算器</Link>
            </div>
          </div>

          <div className="server-tabs">
            {servers.map(server => (
              <button
                key={server}
                className={activeServer === server ? "server-tab active" : "server-tab"}
                onClick={() => changeServer(server)}
              >
                {server}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="container home-two-column">
        <aside className="left-ranking-panel">
          <div className="left-ranking-title">
            <span>今日涨幅榜</span>
            <strong>TOP10</strong>
          </div>

          {todayGrowthTop.length === 0 ? (
            <p className="gold-muted">暂无物品数据</p>
          ) : (
            <div className="left-ranking-list">
              {todayGrowthTop.map((row, index) => {
                const trendClass =
                  row.change.trend === "up"
                    ? "up"
                    : row.change.trend === "down"
                    ? "down"
                    : "flat";

                return (
                  <button
                    key={row.item.id}
                    className="left-ranking-row"
                    onClick={() => {
                      trackItemClick(row.item, "首页涨幅榜");
                      setExpandedId(String(row.item.id));
                      setSearch(row.item.name);
                    }}
                  >
                    <span className={index < 3 ? "medal-rank" : "normal-rank"}>
                      {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : index + 1}
                    </span>

                    <div>
                      <strong>{row.item.name}</strong>
                      <small>{row.item.category}</small>
                    </div>

                    <em className={trendClass}>
                      {row.change.trend === "up" ? "↑" : row.change.trend === "down" ? "↓" : "—"}
                      {Math.abs(row.change.diff).toFixed(0)}万
                    </em>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <section className="home-main-panel">
          <div className="gold-stats slim">
            <div className="gold-stat-card">
              <span>当前物品</span>
              <strong>{stats.itemCount}</strong>
              <em>个</em>
            </div>

            <div className="gold-stat-card">
              <span>物品分类</span>
              <strong>{stats.categoryCount}</strong>
              <em>类</em>
            </div>

            <div className="gold-stat-card">
              <span>今日更新</span>
              <strong>{stats.todayUpdated}</strong>
              <em>项</em>
            </div>

            <div className="gold-stat-card">
              <span>今日收益</span>
              <strong>{stats.todayIncome.toFixed(0)}</strong>
              <em>万</em>
            </div>
          </div>

          <div className="gold-panel">
            <div className="gold-panel-head">
              <div>
                <h2>物价明细</h2>
                <p>点击物品行可展开价格走势图，再次点击收回。</p>
              </div>

              <input
                className="gold-input"
                placeholder="搜索物品名称..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <div className="category-tabs">
              <button className={!category ? "cat-tab active" : "cat-tab"} onClick={() => { setCategory(""); setExpandedId(null); }}>
                全部分类
              </button>
              {categories.map(item => (
                <button
                  key={item}
                  className={category === item ? "cat-tab active" : "cat-tab"}
                  onClick={() => { setCategory(item); setExpandedId(null); }}
                >
                  {item}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <p className="gold-muted">当前区服暂无物品。</p>
            ) : (
              <div className="gold-table">
                {filtered.map(item => {
                  const info = changeInfo(item, history);
                  const rows = itemHistory(item);
                  const points = buildChartPoints(rows);
                  const itemKey = `${item.serverName}-${item.id}`;
                  const open = expandedId === itemKey;
                  const trendClass =
                    info.trend === "up"
                      ? "up"
                      : info.trend === "down"
                      ? "down"
                      : "flat";

                  return (
                    <div className="gold-item" key={`${item.serverName}-${item.id}`}>
                      <button
                        className="gold-item-main"
                        onClick={() => {
                          trackItemClick(item, "首页物价明细");
                          setExpandedId(open ? null : itemKey);
                        }}
                      >
                        <div>
                          <strong>{item.name}</strong>
                          <span>{item.category}</span>
                        </div>

                        <div>
                          <label>商人收</label>
                          <b>{isInvalidPriceItem(item) ? "交易价格波动较大，暂无有效参考数据" : `${item.merchantBuy} 万`}</b>
                        </div>

                        <div>
                          <label>商人出</label>
                          <b>{isInvalidPriceItem(item) ? "交易价格波动较大，暂无有效参考数据" : `${item.merchantSell} 万`}</b>
                        </div>

                        <div className={`trend ${trendClass}`}>
                          {info.trend === "up" ? "↑" : info.trend === "down" ? "↓" : "—"}
                          {Math.abs(info.diff).toFixed(0)}万
                          <small>{info.percent.toFixed(1)}%</small>
                        </div>
                      </button>

                      {open && (
                        <div className="chart-box">
                          <div className="chart-head">
                            <strong>{item.name} 价格走势图</strong>
                            <div className="period-tabs">
                              {periodTabs.map(tab => (
                                <button
                                  key={tab.key}
                                  className={period === tab.key ? "active" : ""}
                                  onClick={() => setPeriod(tab.key)}
                                >
                                  {tab.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {rows.length <= 1 ? (
                            <p className="gold-muted">
                              当前历史数据不足。后续每天打开首页或后台更新价格后，会自动累积走势图数据。
                            </p>
                          ) : (
                            <svg viewBox="0 0 520 180" className="price-chart" preserveAspectRatio="none">
                              <polyline points={points} fill="none" strokeWidth="3" />
                              {rows.map((row, index) => {
                                const values = rows.map(r => Number(r.merchantSell || 0));
                                const min = Math.min(...values);
                                const max = Math.max(...values);
                                const span = max - min || 1;
                                const x = rows.length === 1 ? 260 : (index / (rows.length - 1)) * 520;
                                const y = 180 - ((Number(row.merchantSell || 0) - min) / span) * 180;

                                return <circle key={row.id || index} cx={x} cy={y} r="4" />;
                              })}
                            </svg>
                          )}

                          <div className="history-list">
                            {rows.slice(-6).map((row, index) => (
                              <span key={`${row.serverName}-${row.itemId}-${row.date}-${index}`}>
                                {row.date}：{row.merchantSell}万
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </section>
    </main>
  );
}
