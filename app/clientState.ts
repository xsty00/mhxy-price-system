"use client";

export const SHARED_STATE_KEYS = [
  "mhxy_servers",
  "mhxy_categories",
  "mhxy_items",
  "mhxy_users",
  "mhxy_passcodes",
  "mhxy_operation_logs",
  "mhxy_visit_logs",
  "mhxy_price_history",
  "mhxy_calculator_records",
];

function readLocal(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function hasUsefulValue(value: any) {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "string") return value.trim() !== "";
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

export async function pullAllStateFromServer() {
  if (typeof window === "undefined") return {};
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    const json = await res.json();
    const data = json?.data || {};
    for (const key of SHARED_STATE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(data, key) && hasUsefulValue(data[key])) {
        localStorage.setItem(key, JSON.stringify(data[key]));
      }
    }
    return data;
  } catch (error) {
    console.warn("同步服务器数据失败，继续使用本机缓存", error);
    return {};
  }
}

export async function pushAllStateToServer() {
  if (typeof window === "undefined") return;
  const data: Record<string, any> = {};
  for (const key of SHARED_STATE_KEYS) {
    const value = readLocal(key);
    if (hasUsefulValue(value)) data[key] = value;
  }
  if (Object.keys(data).length === 0) return;
  try {
    await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data }),
    });
  } catch (error) {
    console.warn("上传服务器数据失败", error);
  }
}

export function saveStateValue(key: string, value: any) {
  localStorage.setItem(key, JSON.stringify(value));
  if (!SHARED_STATE_KEYS.includes(key)) return;
  fetch("/api/state", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: { [key]: value } }),
  }).catch(error => console.warn("保存服务器数据失败", key, error));
}
