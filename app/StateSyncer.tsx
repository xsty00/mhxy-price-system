"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    __MHXY_STATE_SYNC_READY?: boolean;
    __MHXY_STATE_SYNCING?: boolean;
  }
}

const STORAGE_MAP: Record<string, string> = {
  servers: "mhxy_servers",
  categories: "mhxy_categories",
  items: "mhxy_items",
  users: "mhxy_users",
  passcodes: "mhxy_passcodes",
  operationLogs: "mhxy_operation_logs",
  visitLogs: "mhxy_visit_logs",
  priceHistory: "mhxy_price_history",
  calculatorRecords: "mhxy_calculator_records",
};

const SHARED_KEYS = Object.values(STORAGE_MAP);

function readJson(key: string, fallback: any) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function collectState() {
  return {
    servers: readJson("mhxy_servers", ["天府之国"]),
    categories: readJson("mhxy_categories", []),
    items: readJson("mhxy_items", []),
    users: readJson("mhxy_users", []),
    passcodes: readJson("mhxy_passcodes", []),
    operationLogs: readJson("mhxy_operation_logs", []),
    visitLogs: readJson("mhxy_visit_logs", []),
    priceHistory: readJson("mhxy_price_history", []),
    calculatorRecords: readJson("mhxy_calculator_records", []),
  };
}

function hasMeaningfulData(state: any) {
  return Boolean(
    (Array.isArray(state?.items) && state.items.length > 0) ||
      (Array.isArray(state?.categories) && state.categories.length > 0) ||
      (Array.isArray(state?.passcodes) && state.passcodes.length > 0) ||
      (Array.isArray(state?.users) && state.users.length > 1)
  );
}

async function pushState() {
  if (typeof window === "undefined") return;
  if (window.__MHXY_STATE_SYNCING) return;

  window.__MHXY_STATE_SYNCING = true;
  try {
    await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: collectState() }),
    });
  } finally {
    window.__MHXY_STATE_SYNCING = false;
  }
}

export default function StateSyncer() {
  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    const originalSetItem = localStorage.setItem.bind(localStorage);

    const schedulePush = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        pushState().catch(() => undefined);
      }, 400);
    };

    async function bootstrap() {
      try {
        const response = await fetch("/api/state", { cache: "no-store" });
        const json = await response.json();
        const remote = json?.data || {};
        const local = collectState();

        if (hasMeaningfulData(remote)) {
          Object.entries(STORAGE_MAP).forEach(([remoteKey, storageKey]) => {
            const value = (remote as any)[remoteKey];
            if (value !== undefined) originalSetItem(storageKey, JSON.stringify(value));
          });
        } else if (hasMeaningfulData(local)) {
          await pushState();
        }
      } catch {
        // 数据库暂时不可用时，不影响本机页面打开。
      } finally {
        if (!stopped) {
          window.__MHXY_STATE_SYNC_READY = true;
          window.dispatchEvent(new Event("mhxy-state-ready"));
        }
      }
    }

    localStorage.setItem = function patchedSetItem(key: string, value: string) {
      originalSetItem(key, value);
      if (SHARED_KEYS.includes(key)) schedulePush();
    };

    bootstrap();

    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      localStorage.setItem = originalSetItem;
    };
  }, []);

  return null;
}
