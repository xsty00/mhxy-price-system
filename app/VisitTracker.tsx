"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

function readJson(key: string, fallback: any) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
  catch { return fallback; }
}

function pageName(pathname: string) {
  if (pathname === "/") return "首页";
  if (pathname.startsWith("/prices")) return "物价库";
  if (pathname.startsWith("/calculator")) return "收益计算器";
  if (pathname.startsWith("/records")) return "收益记录";
  if (pathname.startsWith("/admin")) return "后台管理";
  if (pathname.startsWith("/login")) return "后台登录";
  if (pathname.startsWith("/access")) return "口令登录";
  return pathname;
}

export function getActiveServer() {
  return localStorage.getItem("mhxy_active_server") || "天府之国";
}

export function addVisitLog(input: {
  type?: "page_view" | "item_click";
  page?: string;
  serverName?: string;
  itemId?: number | string | null;
  itemName?: string | null;
}) {
  const logs = readJson("mhxy_visit_logs", []);
  const next = [{
    id: Date.now() + Math.floor(Math.random() * 1000000),
    type: input.type || "page_view",
    page: input.page || "",
    serverName: input.serverName || getActiveServer(),
    itemId: input.itemId ?? null,
    itemName: input.itemName ?? null,
    time: new Date().toLocaleString(),
    date: new Date().toISOString().slice(0, 10),
  }, ...(Array.isArray(logs) ? logs : [])].slice(0, 10000);

  localStorage.setItem("mhxy_visit_logs", JSON.stringify(next));
}

export function trackItemClick(item: any, page = "物品点击") {
  addVisitLog({
    type: "item_click",
    page,
    serverName: item?.serverName || getActiveServer(),
    itemId: item?.id ?? null,
    itemName: item?.name || item?.itemName || "",
  });
}

export default function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;

    const key = `mhxy_last_page_log_${pathname}`;
    const last = Number(sessionStorage.getItem(key) || 0);
    const now = Date.now();

    if (now - last < 1200) return;

    sessionStorage.setItem(key, String(now));

    addVisitLog({
      type: "page_view",
      page: pageName(pathname),
      serverName: getActiveServer(),
    });
  }, [pathname]);

  return null;
}
