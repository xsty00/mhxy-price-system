"use client";

import { trackItemClick } from "../VisitTracker";
import { pullAllStateFromServer } from "../clientState";

import { useEffect, useState } from "react";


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
};

function isAdmin(user: any) {
  return user && (user.role === "superadmin" || user.role === "admin");
}

export default function PricesPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [servers, setServers] = useState<string[]>([]);
  const [activeServer, setActiveServer] = useState("天府之国");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function initPageData() {
      await pullAllStateFromServer();
      if (cancelled) return;
    const user = JSON.parse(localStorage.getItem("mhxy_current_user") || "null");
    const access = JSON.parse(localStorage.getItem("mhxy_current_access") || "null");
    const allServers = JSON.parse(localStorage.getItem("mhxy_servers") || '["天府之国"]');

    let allowed = allServers;

    if (!isAdmin(user)) {
      allowed = access?.serverNames || ["天府之国"];
    } else if (user.role === "admin") {
      allowed = user.serverNames || ["天府之国"];
    }

    setServers(allowed);

    const stored = localStorage.getItem("mhxy_active_server") || allowed[0] || "天府之国";
    const finalServer = allowed.includes(stored) ? stored : allowed[0] || "天府之国";

    setActiveServer(finalServer);

    const saved = localStorage.getItem("mhxy_items");
    if (saved) {
      setItems(
        JSON.parse(saved).map((item: any) => ({
          ...item,
          serverName: item.serverName || "天府之国",
          merchantBuy: Number(item.merchantBuy || 0),
          merchantSell: Number(item.merchantSell || 0),
        }))
      );
    }

    }
    initPageData();
    return () => { cancelled = true; };
  }, []);

  function changeServer(server: string) {
    if (!servers.includes(server)) return alert("你没有该区服权限");
    setActiveServer(server);
    localStorage.setItem("mhxy_active_server", server);
    setCategory("");
  }

  const currentItems = items.filter(item => item.serverName === activeServer);
  const categories = Array.from(new Set(currentItems.map(item => item.category)));

  const filtered = currentItems
    .filter(item => item.name.toLowerCase().includes(search.toLowerCase()))
    .filter(item => (category ? item.category === category : true));

  return (
    <main className="container" style={{ paddingTop: 32 }}>
      <div className="card">
        <h1>物价库 · {activeServer}</h1>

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

        <input
          className="input"
          placeholder="搜索物品名称..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ maxWidth: 520, margin: "16px 0 18px" }}
        />

        {categories.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
            <button
              className={!category ? "btn" : "btn secondary"}
              onClick={() => setCategory("")}
            >
              全部分类
            </button>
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

        {filtered.length === 0 ? (
          <p className="muted">当前区服暂无物品。</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>区服</th>
                  <th>分类</th>
                  <th>物品</th>
                  <th>商人收</th>
                  <th>商人出</th>
                    <th>更新时间</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map(item => (
                  <tr key={item.id} onClick={() => trackItemClick(item, "物价库")} style={{ cursor: "pointer" }}>
                    <td>{item.serverName}</td>
                    <td><span className="badge">{item.category}</span></td>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.merchantBuy}万</td>
                    <td>{item.merchantSell}万</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
