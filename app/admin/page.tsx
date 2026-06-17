"use client";

import * as XLSX from "xlsx";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { pullAllStateFromServer, pushAllStateToServer, saveStateValue } from "../clientState";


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


type PermissionKey =
  | "items"
  | "members"
  | "backup"
  | "servers"
  | "passcodes"
  | "approval"
  | "logs"
  | "stats";

type User = {
  id: number;
  account?: string;
  username: string;
  password: string;
  nickname: string;
  role: "superadmin" | "admin" | "user";
  accountType?: string;
  memberType?: string;
  serverNames?: string[];
  active?: boolean;
  status?: "pending" | "active" | "rejected";
  expireTime?: string;
  permissions?: any;
  createdByAdminId?: number;
  createdByAdminName?: string;
  sourcePasscode?: string;
  createdBy?: any;
};

type Category = {
  id: number;
  name: string;
  serverName: string;
  sortOrder?: number;
};

type Item = {
  id: number;
  name: string;
  category: string;
  serverName: string;
  merchantBuy: number;
  merchantSell: number;
  sortOrder?: number;
  updatedAt?: string;
};

type Passcode = {
  id: number;
  code: string;
  name: string;
  active: boolean;
  expireAt: string;
  serverNames: string[];
  userId?: number;
  sessionId?: string;
  lastLoginAt?: string;
  createdAt: string;
  serverName?: string;
  createdByAdminId?: number;
  createdByAdminName?: string;
};

type Log = {
  id: number;
  operatorName: string;
  action: string;
  time: string;
};

const SUPER_PERMISSIONS: Record<PermissionKey, boolean> = {
  items: true,
  members: true,
  backup: true,
  servers: true,
  passcodes: true,
  approval: true,
  logs: true,
  stats: true,
};

const PERMISSIONS: { key: PermissionKey; label: string }[] = [
  { key: "items", label: "物品管理" },
  { key: "members", label: "会员管理" },
  { key: "servers", label: "服务器管理" },
  { key: "passcodes", label: "口令生成" },
  { key: "approval", label: "账号审批" },
  { key: "backup", label: "数据备份" },
  { key: "logs", label: "操作记录" },
  { key: "stats", label: "运营统计" },
];

const MEMBER_TYPES = [
  "普通会员",
  "日卡会员",
  "周卡会员",
  "月卡会员",
  "季卡会员",
  "年卡会员",
  "永久会员",
];

const ACCOUNT_TYPES = ["普通用户数据", "管理员", "超级管理员"];

function normalizeServers(value: any) {
  if (Array.isArray(value?.serverNames) && value.serverNames.length > 0) {
    return value.serverNames;
  }

  if (value?.serverName) return [value.serverName];

  return ["天府之国"];
}

function normalizePerms(value: any): Partial<Record<PermissionKey, boolean>> {
  if (value?.role === "superadmin") return SUPER_PERMISSIONS;

  if (Array.isArray(value?.permissions)) {
    return {
      items: value.permissions.includes("items"),
      members: value.permissions.includes("members"),
      backup: value.permissions.includes("backup"),
      servers: value.permissions.includes("servers"),
      passcodes: value.permissions.includes("passcodes"),
      approval: value.permissions.includes("approval"),
      logs: value.permissions.includes("logs"),
    };
  }

  return value?.permissions || {};
}

function makeCode() {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

function makeAccount() {
  return "K" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
}

function makePassword() {
  return Math.random().toString(36).slice(2, 10);
}

export default function AdminPage() {
  const router = useRouter();

  const [current, setCurrent] = useState<User | null>(null);
  const [module, setModule] = useState("items");
  const [servers, setServers] = useState<string[]>([]);
  const [activeServer, setActiveServer] = useState("天府之国");
  const [activeItemCategory, setActiveItemCategory] = useState("全部分类");

  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [passcodes, setPasscodes] = useState<Passcode[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [visitLogs, setVisitLogs] = useState<any[]>([]);
  const [localBackups, setLocalBackups] = useState<any[]>([]);
  const [historyKeyword, setHistoryKeyword] = useState("");
  const [statsServer, setStatsServer] = useState("当前区服");

  const [newServer, setNewServer] = useState("");
  const [copySourceServer, setCopySourceServer] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemCategory, setItemCategory] = useState("");
  const [merchantBuy, setMerchantBuy] = useState("");
  const [merchantSell, setMerchantSell] = useState("");

  const [userAccount, setUserAccount] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [userNickname, setUserNickname] = useState("");
  const [userRole, setUserRole] = useState<"admin" | "user">("user");
  const [userMemberType, setUserMemberType] = useState("普通会员");
  const [userExpireTime, setUserExpireTime] = useState("");
  const [userServers, setUserServers] = useState<string[]>(["天府之国"]);

  const [filterServer, setFilterServer] = useState("当前区服");
  const [filterMemberType, setFilterMemberType] = useState("全部类型");
  const [filterAccountType, setFilterAccountType] = useState("全部身份");
  const [keyword, setKeyword] = useState("");

  const [passName, setPassName] = useState("");
  const [passDays, setPassDays] = useState("30");
  const [passMemberType, setPassMemberType] = useState("普通会员");
  const [passServers, setPassServers] = useState<string[]>(["天府之国"]);

  useEffect(() => {
    let cancelled = false;

    async function initAdmin() {
      await pullAllStateFromServer();
      if (cancelled) return;
    const admin =
      JSON.parse(localStorage.getItem("mhxy_current_admin") || "null") ||
      JSON.parse(localStorage.getItem("mhxy_current_user") || "null");

    if (!admin || (admin.role !== "superadmin" && admin.role !== "admin")) {
      router.push("/login");
      return;
    }

    const fixedAdmin = {
      ...admin,
      serverNames: normalizeServers(admin),
      permissions: normalizePerms(admin),
    };

    setCurrent(fixedAdmin);

    const savedServers = JSON.parse(localStorage.getItem("mhxy_servers") || "[]");
    const serverList = Array.isArray(savedServers) && savedServers.length > 0 ? savedServers : ["天府之国"];

    localStorage.setItem("mhxy_servers", JSON.stringify(serverList));
    setServers(serverList);

    const allowedServers =
      fixedAdmin.role === "superadmin"
        ? serverList
        : serverList.filter((server: string) => fixedAdmin.serverNames.includes(server));

    const storedServer = localStorage.getItem("mhxy_active_server") || allowedServers[0] || "天府之国";
    const finalServer = allowedServers.includes(storedServer) ? storedServer : allowedServers[0] || "天府之国";

    setActiveServer(finalServer);
    localStorage.setItem("mhxy_active_server", finalServer);
    setUserServers([finalServer]);
    setPassServers([finalServer]);

    const rawCategories = JSON.parse(localStorage.getItem("mhxy_categories") || "[]");
    const fixedCategories = rawCategories.map((cat: any, index: number) =>
      typeof cat === "string"
        ? { id: Date.now() + index, name: cat, serverName: "天府之国" }
        : { ...cat, serverName: cat.serverName || "天府之国" }
    );

    setCategories(fixedCategories);
    localStorage.setItem("mhxy_categories", JSON.stringify(fixedCategories));

    const rawItems = JSON.parse(localStorage.getItem("mhxy_items") || "[]");
    const fixedItems = rawItems.map((item: any) => ({
      ...item,
      serverName: item.serverName || "天府之国",
      merchantBuy: Number(item.merchantBuy || 0),
      merchantSell: Number(item.merchantSell || 0),
    }));

    setItems(fixedItems);
    localStorage.setItem("mhxy_items", JSON.stringify(fixedItems));

    const rawUsers = JSON.parse(localStorage.getItem("mhxy_users") || "[]");
    const fixedUsers = rawUsers.map((user: any) => ({
      ...user,
      username: user.username || user.account,
      account: user.account || user.username,
      accountType:
        user.role === "superadmin"
          ? "超级管理员"
          : user.role === "admin"
          ? "管理员"
          : user.accountType || "普通用户数据",
      memberType: user.role === "superadmin" ? "永久会员" : user.memberType || "普通会员",
      serverNames: normalizeServers(user),
      active: user.active !== false,
      status: user.status || "active",
      expireTime: user.expireTime || "-",
      permissions: normalizePerms(user),
    }));

    setUsers(fixedUsers);
    localStorage.setItem("mhxy_users", JSON.stringify(fixedUsers));

    const rawPasscodes = JSON.parse(localStorage.getItem("mhxy_passcodes") || "[]");
    const fixedPasscodes = rawPasscodes.map((p: any) => ({
      ...p,
      serverNames: p.serverNames || (p.serverName ? [p.serverName] : ["天府之国"]),
    }));

    setPasscodes(fixedPasscodes);
    localStorage.setItem("mhxy_passcodes", JSON.stringify(fixedPasscodes));

    setLogs(JSON.parse(localStorage.getItem("mhxy_operation_logs") || "[]"));
    setVisitLogs(JSON.parse(localStorage.getItem("mhxy_visit_logs") || "[]"));
    setLocalBackups(JSON.parse(localStorage.getItem("mhxy_local_backups") || "[]"));

    if (fixedAdmin.role === "admin") {
      const first = PERMISSIONS.find(item => fixedAdmin.permissions?.[item.key]);
      setModule(first?.key || "none");
    }


      pushAllStateToServer();
    }

    initAdmin();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const isSuperAdmin = current?.role === "superadmin";

  const allowedServers = useMemo(() => {
    if (!current) return [];
    if (isSuperAdmin) return servers;
    return servers.filter(server => (current.serverNames || []).includes(server));
  }, [current, servers, isSuperAdmin]);


  function logoutAdmin() {
    localStorage.removeItem("mhxy_current_admin");
    localStorage.removeItem("mhxy_current_user");
    window.location.href = "/login";
  }

  function can(key: PermissionKey) {
    if (isSuperAdmin) return true;
    return current?.permissions?.[key] === true;
  }

  function hasServer(server: string) {
    if (isSuperAdmin) return true;
    return current?.serverNames?.includes(server) === true;
  }

  function addLog(action: string) {
    if (!current) return;

    const next = [
      {
        id: Date.now(),
        operatorName: current.nickname || current.username,
        action,
        time: new Date().toLocaleString(),
      },
      ...logs,
    ];

    setLogs(next);
    saveStateValue("mhxy_operation_logs", next);
  }

  function saveServers(next: string[]) {
    setServers(next);
    saveStateValue("mhxy_servers", next);
  }

  function saveCategories(next: Category[]) {
    setCategories(next);
    saveStateValue("mhxy_categories", next);
  }

  function saveItems(next: Item[]) {
    setItems(next);
    saveStateValue("mhxy_items", next);
  }

  function saveUsers(next: User[]) {
    setUsers(next);
    saveStateValue("mhxy_users", next);
  }

  function savePasscodes(next: Passcode[]) {
    setPasscodes(next);
    saveStateValue("mhxy_passcodes", next);
  }

  function changeServer(server: string) {
    if (!hasServer(server)) return alert("你没有该区服权限");

    setActiveServer(server);
    setActiveItemCategory("全部分类");
    setActiveCategory("");
    localStorage.setItem("mhxy_active_server", server);
    setUserServers([server]);
    setPassServers([server]);

    const firstCategory = categories.find(cat => cat.serverName === server)?.name || "";
    setItemCategory(firstCategory);
  }

  function toggleServer(list: string[], server: string, setter: (next: string[]) => void) {
    const available = getAdminAvailableServers();

    if (server === "__ALL__") {
      setter(available);
      return;
    }

    if (!available.includes(server)) return alert("你没有该区服权限");

    if (list.includes(server)) {
      if (list.length === 1) return alert("至少选择一个区服");
      setter(list.filter(item => item !== server));
    } else {
      setter([...list, server]);
    }
  }

  const currentCategories = normalizeCategorySort(categories.filter(cat => cat.serverName === activeServer));
  const currentItems = normalizeItemSort(items.filter(item => item.serverName === activeServer));

  function addServer() {
    if (!can("servers")) return alert("无权限");

    const value = newServer.trim();

    if (!value) return alert("请输入服务器名称");
    if (servers.includes(value)) return alert("服务器已存在");

    const nextServers = [...servers, value];
    saveServers(nextServers);

    if (copySourceServer) {
      const sourceCategories = categories.filter(cat => cat.serverName === copySourceServer);
      const sourceItems = items.filter(item => item.serverName === copySourceServer);

      const copiedCategories = sourceCategories.map((cat, index) => ({
        id: Date.now() + index + Math.floor(Math.random() * 100000),
        name: cat.name,
        serverName: value,
      }));

      const copiedItems = sourceItems.map((item, index) => ({
        id: Date.now() + index + 100000 + Math.floor(Math.random() * 100000),
        name: item.name,
        category: item.category,
        serverName: value,
        merchantBuy: 0,
        merchantSell: 0,
      }));

      saveCategories([...categories, ...copiedCategories]);
      saveItems([...items, ...copiedItems]);

      addLog(`新增服务器：${value}，复制 ${copySourceServer} 物品库结构，价格已清空`);
    } else {
      addLog(`新增服务器：${value}`);
    }

    setNewServer("");
    setCopySourceServer("");
  }


  function deleteServer(server: string) {
    if (!can("servers")) return alert("无权限");

    if (users.some(user => (user.serverNames || []).includes(server))) {
      return alert("该服务器下还有用户，不能删除");
    }

    if (categories.some(cat => cat.serverName === server)) {
      return alert("该服务器下还有分类，不能删除");
    }

    if (items.some(item => item.serverName === server)) {
      return alert("该服务器下还有物品，不能删除");
    }

    if (!confirm(`确定删除服务器「${server}」吗？`)) return;

    saveServers(servers.filter(item => item !== server));
    addLog(`删除服务器：${server}`);
  }


  function itemUpdatedDate(item: Item) {
    return item.updatedAt || "-";
  }

  function normalizeCategorySort(list: Category[]) {
    return [...list]
      .map((cat, index) => ({ ...cat, sortOrder: typeof cat.sortOrder === "number" ? cat.sortOrder : index }))
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  }

  function normalizeItemSort(list: Item[]) {
    return [...list]
      .map((item, index) => ({ ...item, sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : index }))
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  }

  function moveCategory(categoryId: number, direction: "up" | "down") {
    const current = normalizeCategorySort(categories.filter(cat => cat.serverName === activeServer));
    const index = current.findIndex(cat => cat.id === categoryId);
    if (index < 0) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= current.length) return;

    const swapped = [...current];
    [swapped[index], swapped[target]] = [swapped[target], swapped[index]];

    const orderMap = new Map<number, number>();
    swapped.forEach((cat, i) => orderMap.set(cat.id, i));

    saveCategories(categories.map(cat =>
      cat.serverName === activeServer && orderMap.has(cat.id)
        ? { ...cat, sortOrder: orderMap.get(cat.id) }
        : cat
    ));

    addLog(`调整分类排序：${activeServer}`);
  }

  function moveItem(itemId: number, direction: "up" | "down") {
    const current = normalizeItemSort(items.filter(item => {
      const serverOk = (item.serverName || "天府之国") === activeServer;
      const categoryOk = activeItemCategory === "全部分类" ? true : item.category === activeItemCategory;
      return serverOk && categoryOk;
    }));

    const index = current.findIndex(item => item.id === itemId);
    if (index < 0) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= current.length) return;

    const swapped = [...current];
    [swapped[index], swapped[target]] = [swapped[target], swapped[index]];

    const orderMap = new Map<string, number>();
    swapped.forEach((item, i) => orderMap.set(`${item.serverName}-${item.id}`, i));

    saveItems(items.map(item => {
      const key = `${item.serverName}-${item.id}`;
      return orderMap.has(key)
        ? { ...item, sortOrder: orderMap.get(key) }
        : item;
    }));

    addLog(`调整物品排序：${activeServer}`);
  }

  function addCategory() {
    if (!can("items")) return alert("无权限");

    const value = newCategory.trim();

    if (!value) return alert("请输入分类名称");
    if (categories.some(cat => cat.name === value && cat.serverName === activeServer)) {
      return alert("该区服分类已存在");
    }

    const nextItem = {
      id: Date.now(),
      name: value,
      serverName: activeServer,
      sortOrder: categories.filter(cat => cat.serverName === activeServer).length,
    };

    saveCategories([...categories, nextItem]);
    setNewCategory("");
    setActiveCategory(value);
    setItemCategory(value);
    addLog(`新增分类：${activeServer} / ${value}`);
  }

  function deleteCategory(category: string) {
    if (!can("items")) return alert("无权限");

    if (items.some(item => item.category === category && item.serverName === activeServer)) {
      return alert("分类下还有物品，不能删除");
    }

    if (!confirm("确定删除这个分类吗？")) return;

    saveCategories(categories.filter(cat => !(cat.name === category && cat.serverName === activeServer)));
    setActiveCategory("");
    setItemCategory("");
    addLog(`删除分类：${activeServer} / ${category}`);
  }

  function addItem() {
    if (!can("items")) return alert("无权限");
    if (!itemName.trim()) return alert("请输入物品名称");
    if (!itemCategory) return alert("请选择分类");

    const nextItem = {
      id: Date.now(),
      name: itemName.trim(),
      category: itemCategory,
      serverName: activeServer,
      merchantBuy: Number(merchantBuy || 0),
      merchantSell: Number(merchantSell || 0),
      sortOrder: items.filter(item => (item.serverName || "天府之国") === activeServer && item.category === itemCategory).length,
      updatedAt: todayCN(),
    };

    saveItems([...items, nextItem]);
    setItemName("");
    setMerchantBuy("");
    setMerchantSell("");
    addLog(`新增物品：${activeServer} / ${nextItem.name}`);
  }

  function updateItem(id: number, key: keyof Item, value: any) {
    setItems(
      items.map(item =>
        item.id === id && (item.serverName || "天府之国") === activeServer
          ? {
              ...item,
              [key]:
                key === "merchantBuy" || key === "merchantSell"
                  ? Number(value || 0)
                  : value,
              updatedAt:
                key === "merchantBuy" || key === "merchantSell"
                  ? todayCN()
                  : item.updatedAt,
            }
          : item
      )
    );
  }


  function appendPriceHistorySnapshot(nextItems: Item[]) {
    const history = JSON.parse(localStorage.getItem("mhxy_price_history") || "[]");
    const today = todayCN();

    const nextHistory = [...history];

    nextItems.forEach(item => {
      const existsToday = nextHistory.some((row: any) => {
        return row.itemId === item.id && row.serverName === item.serverName && row.date === today;
      });

      const latestSameDayIndex = nextHistory.findIndex((row: any) => {
        return row.itemId === item.id && row.serverName === item.serverName && row.date === today;
      });

      const row = {
        id: `${item.serverName}-${item.id}-${today}`,
        itemId: item.id,
        itemName: item.name,
        serverName: item.serverName,
        category: item.category,
        merchantBuy: Number(item.merchantBuy || 0),
        merchantSell: Number(item.merchantSell || 0),
        date: today,
        time: new Date().toLocaleString(),
      };

      if (existsToday && latestSameDayIndex >= 0) {
        nextHistory[latestSameDayIndex] = {
          ...nextHistory[latestSameDayIndex],
          ...row,
          id: nextHistory[latestSameDayIndex].id || row.id,
        };
      } else {
        nextHistory.push(row);
      }
    });

    saveStateValue("mhxy_price_history", nextHistory);
  }

  function saveItemChanges() {
    saveItems(items);
    appendPriceHistorySnapshot(items.filter(item => item.serverName === activeServer));
    addLog(`保存物品数据：${activeServer}`);
    alert("物品数据已保存");
  }


  function csvCell(value: any) {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  }

  function downloadItemPriceTemplate() {
    const rows = items
      .filter(item => (item.serverName || "天府之国") === activeServer)
      .filter(item => (activeCategory ? item.category === activeCategory : true));

    if (rows.length === 0) {
      alert("当前区服/分类暂无物品，无法生成表格");
      return;
    }

    const escapeHtml = (value: any) => {
      return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    };

    const tableRows = rows.map(item => `
      <tr>
        <td>${escapeHtml(item.id)}</td>
        <td>${escapeHtml(item.serverName || activeServer)}</td>
        <td>${escapeHtml(item.category)}</td>
        <td>${escapeHtml(item.name)}</td>
        <td>${escapeHtml(item.merchantBuy)}</td>
        <td>${escapeHtml(item.merchantSell)}</td>
        <td></td>
      </tr>
    `).join("");

    const html = `
      <html>
        <head>
          <meta charset="UTF-8" />
          <style>
            table { border-collapse: collapse; }
            th, td { border: 1px solid #999; padding: 6px 10px; text-align: left; }
            th { background: #f3f4f6; font-weight: bold; }
          </style>
        </head>
        <body>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>区服</th>
                <th>分类</th>
                <th>物品名称</th>
                <th>商人收</th>
                <th>商人出</th>
                <th>备注</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </body>
      </html>
    `;

    const blob = new Blob(["\\ufeff" + html], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const categoryName = activeCategory || "全部分类";
    a.href = url;
    a.download = `${activeServer}-${categoryName}-物品价格导入表.xls`;
    a.click();
    URL.revokeObjectURL(url);

    addLog(`下载 Excel 物品价格导入表：${activeServer} / ${categoryName}`);
  }


  function parseCsvLine(line: string) {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const next = line[i + 1];

      if (char === '"' && inQuotes && next === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === "," && !inQuotes) {
        result.push(current);
        current = "";
      } else {
        current += char;
      }
    }

    result.push(current);
    return result.map(item => item.trim());
  }


  function parseExcelHtmlTable(text: string) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, "text/html");
    const table = doc.querySelector("table");

    if (!table) return [];

    return Array.from(table.querySelectorAll("tr")).map(tr => {
      return Array.from(tr.querySelectorAll("th,td")).map(cell => {
        return (cell.textContent || "").trim();
      });
    }).filter(row => row.length > 0);
  }

  
  function importItemPriceTemplate(file: File) {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });

        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        if (!json || json.length < 2) {
          alert("表格为空");
          return;
        }

        const headers = json[0] as string[];

        const idx = (...names: string[]) =>
          headers.findIndex(h => names.includes(h));

        const idI = idx("ID","id");
        const serverI = idx("区服","serverName");
        const catI = idx("分类","category");
        const nameI = idx("物品名称","name");
        const buyI = idx("商人收","merchantBuy");
        const sellI = idx("商人出","merchantSell");

        let itemsArr = [...items];
        let catsArr = [...categories];

        let up=0,cr=0,sk=0;

        json.slice(1).forEach((r:any[],i:number)=>{
          const server = String(r[serverI] || activeServer || "天府之国").trim();
          const cat = String(r[catI] || "").trim();
          const name = String(r[nameI] || "").trim();

          if(!server || !cat || !name){sk++;return;}

          const buy = Number(r[buyI]||0);
          const sell = Number(r[sellI]||0);

          const id = Number(r[idI]||0);

          const found = itemsArr.findIndex(it=>{
            if(id && Number(it.id)===id) return true;
            return (it.serverName||"天府之国")===server && it.category===cat && it.name===name;
          });

          if(found>=0){
            itemsArr[found]={...itemsArr[found],serverName:String(server),category:String(cat),name:String(name),merchantBuy:Number(buy||0),merchantSell:Number(sell||0),updatedAt:new Date().toISOString().slice(0,10)};
            up++;
          }else{
            itemsArr.push({id:Date.now()+i,serverName:String(server),category:String(cat),name:String(name),merchantBuy:Number(buy||0),merchantSell:Number(sell||0),updatedAt:new Date().toISOString().slice(0,10),sortOrder:itemsArr.length});
            cr++;
          }
        });

        const safeItemsArr = itemsArr
          .filter(item => item && item.name !== undefined && item.name !== null)
          .map(item => ({
            ...item,
            name: String(item.name || "").trim(),
            category: String(item.category || "").trim(),
            serverName: String(item.serverName || activeServer || "天府之国").trim(),
            merchantBuy: Number(item.merchantBuy || 0),
            merchantSell: Number(item.merchantSell || 0),
          }))
          .filter(item => item.name && item.category && item.serverName);

        const today = todayCN();

        const finalItems = safeItemsArr
          .map(item => ({
            ...item,
            name: String(item.name || "").trim(),
            category: String(item.category || "").trim(),
            serverName: String(item.serverName || activeServer || "天府之国").trim(),
            merchantBuy: Number(item.merchantBuy || 0),
            merchantSell: Number(item.merchantSell || 0),
            updatedAt: today,
          }))
          .filter(item => item.name && item.category && item.serverName);

        saveItems(finalItems);
        appendPriceHistorySnapshot(finalItems);
        saveCategories(catsArr);

        addLog(`Excel导入：更新${up} 新增${cr} 跳过${sk}`);
        alert(`完成：更新${up} 新增${cr} 跳过${sk}`);
      } catch (err) {
        console.error(err);
        alert("Excel解析失败");
      }
    };

    reader.readAsArrayBuffer(file);
  }

function deleteItem(id: number) {
    const target = items.find(item => item.id === id && (item.serverName || "天府之国") === activeServer);
    if (!target) return;
    if (!confirm("确定删除这个物品吗？")) return;

    saveItems(items.filter(item => !(item.id === id && (item.serverName || "天府之国") === activeServer)));
    addLog(`删除物品：${target.serverName} / ${target.name}`);
  }


  function getAdminAvailableServers() {
    if (!current) return servers;

    if (isSuperAdmin) return servers;

    const allowed = Array.isArray(current.serverNames) && current.serverNames.length > 0
      ? current.serverNames
      : servers;

    return servers.filter(server => allowed.includes(server));
  }

  function isAllServersSelected(selected: string[]) {
    const available = getAdminAvailableServers();
    return available.length > 0 && available.every(server => selected.includes(server));
  }

  function toggleServerSelection(selected: string[], server: string) {
    const available = getAdminAvailableServers();

    if (server === "__ALL__") {
      return isAllServersSelected(selected) ? [] : available;
    }

    return selected.includes(server)
      ? selected.filter(item => item !== server)
      : [...selected, server];
  }

  function visibleUsers() {
    if (!current) return [];

    if (isSuperAdmin) {
      return users.filter(user => user.role !== "superadmin");
    }

    return users.filter(user => {
      if (user.role === "superadmin") return false;

      const isSelf = user.id === current.id;

      const createdByMe =
        user.createdByAdminId === current.id ||
        user.createdBy === current.username ||
        user.createdByAdminName === current.username ||
        user.createdByAdminName === current.nickname;

      const boundByMyPasscode = passcodes.some(pass => {
        return (
          pass.userId === user.id &&
          (
            pass.createdByAdminId === current.id ||
            pass.createdByAdminName === current.username ||
            pass.createdByAdminName === current.nickname
          )
        );
      });

      return isSelf || createdByMe || boundByMyPasscode;
    });
  }

  const filteredUsers = useMemo(() => {
    return visibleUsers().filter(user => {
      const userServers = user.serverNames || ["天府之国"];

      const serverOk =
        filterServer === "全部服务器"
          ? true
          : filterServer === "当前区服"
          ? userServers.includes(activeServer)
          : userServers.includes(filterServer);

      const memberOk =
        filterMemberType === "全部类型" || user.memberType === filterMemberType;

      const accountOk =
        filterAccountType === "全部身份" || user.accountType === filterAccountType;

      const key = keyword.trim().toLowerCase();

      const keywordOk =
        !key ||
        String(user.username || "").toLowerCase().includes(key) ||
        String(user.nickname || "").toLowerCase().includes(key);

      return serverOk && memberOk && accountOk && keywordOk;
    });
  }, [users, current, filterServer, filterMemberType, filterAccountType, keyword, activeServer]);

  function addUser() {
    if (!can("members")) return alert("无权限");
    if (!userAccount.trim()) return alert("请输入账号");
    if (!userPassword.trim()) return alert("请输入密码");
    if (!userNickname.trim()) return alert("请输入昵称");

    if (!isSuperAdmin && userRole === "admin") {
      return alert("只有超级管理员可以创建管理员");
    }

    if (users.some(user => user.username === userAccount.trim() || user.account === userAccount.trim())) {
      return alert("账号已存在");
    }

    const selectedServers = userServers.filter(server => hasServer(server));
    if (selectedServers.length === 0) return alert("请选择区服");

    const nextUser: User = {
      id: Date.now(),
      account: userAccount.trim(),
      username: userAccount.trim(),
      password: userPassword.trim(),
      nickname: userNickname.trim(),
      role: userRole,
      accountType: userRole === "admin" ? "管理员" : "普通用户数据",
      memberType: userRole === "admin" ? "永久会员" : userMemberType,
      serverNames: selectedServers.length > 0 ? selectedServers : getAdminAvailableServers(),
      active: isSuperAdmin,
      status: isSuperAdmin ? "active" : "pending",
      expireTime: userExpireTime || "-",
      permissions:
        userRole === "admin"
          ? {
              items: true,
              members: true,
              backup: false,
              servers: false,
              passcodes: false,
              approval: false,
              logs: false,
            }
          : {},
      createdByAdminId: current?.id,
      createdByAdminName: current?.nickname || current?.username,
    };

    saveUsers([...users, nextUser]);

    setUserAccount("");
    setUserPassword("");
    setUserNickname("");
    setUserRole("user");
    setUserExpireTime("");

    addLog(isSuperAdmin ? `新增账号：${nextUser.username}` : `提交账号审批：${nextUser.username}`);
    alert(isSuperAdmin ? "账号创建成功" : "账号已提交审批");
  }


  function canManageUserRecord(user: User) {
    if (!current) return false;
    if (user.role === "superadmin") return false;
    if (isSuperAdmin) return true;

    const isSelf = user.id === current.id;

    const createdByMe =
      user.createdByAdminId === current.id ||
      user.createdBy === current.username ||
      user.createdByAdminName === current.username ||
      user.createdByAdminName === current.nickname;

    const boundByMyPasscode = passcodes.some(pass => {
      return (
        pass.userId === user.id &&
        (
          pass.createdByAdminId === current.id ||
          pass.createdByAdminName === current.username ||
          pass.createdByAdminName === current.nickname
        )
      );
    });

    return isSelf || createdByMe || boundByMyPasscode;
  }


  function toggleUserServerSelection(user: User, server: string) {
    const currentServers = Array.isArray(user.serverNames) ? user.serverNames : [];
    const available = getAdminAvailableServers();

    let nextServers: string[];

    if (server === "__ALL__") {
      nextServers = available;
    } else {
      if (!available.includes(server)) return alert("你没有该区服权限");

      if (currentServers.includes(server)) {
        if (currentServers.length === 1) return alert("至少绑定一个区服");
        nextServers = currentServers.filter(item => item !== server);
      } else {
        nextServers = [...currentServers, server];
      }
    }

    updateUser(user.id, "serverNames", nextServers);
  }

  function updateUser(id: number, key: keyof User, value: any) {
    const target = users.find(user => user.id === id);
    if (!target) return;
    if (!canManageUserRecord(target)) return alert("只能管理自己创建的账号");

    setUsers(
      users.map(user => {
        if (user.id !== id) return user;
        if (user.role === "superadmin") return user;

        const patch: Partial<User> = { [key]: value };

        if (key === "accountType") {
          if (value === "管理员") {
            patch.role = "admin";
            patch.memberType = "永久会员";
            patch.permissions = {
              items: true,
              members: true,
              backup: false,
              servers: false,
              passcodes: false,
              approval: false,
              logs: false,
            };
          } else {
            patch.role = "user";
            patch.permissions = {};
          }
        }

        return { ...user, ...patch };
      })
    );
  }

  function saveUser(user: User) {
    if (!canManageUserRecord(user)) return alert("只能保存自己创建的账号");

    saveUsers(users);
    addLog(`保存账号修改：${user.username}`);
    alert("账号信息已保存");
  }

  function deleteUser(id: number) {
    const target = users.find(user => user.id === id);
    if (!target) return;
    if (target.role === "superadmin") return alert("不能删除超级管理员");
    if (!canManageUserRecord(target)) return alert("只能删除自己创建的账号");
    if (!confirm("确定删除这个账号吗？")) return;

    saveUsers(users.filter(user => user.id !== id));
    addLog(`删除账号：${target.username}`);
  }

  function updatePermission(id: number, key: PermissionKey, checked: boolean) {
    if (!isSuperAdmin) return alert("只有超级管理员可以修改权限");

    saveUsers(
      users.map(user =>
        user.id === id
          ? {
              ...user,
              permissions: {
                ...(normalizePerms(user) || {}),
                [key]: checked,
              },
            }
          : user
      )
    );

    addLog(`修改管理员权限：${id} / ${key} = ${checked}`);
  }

  function approveUser(id: number, ok: boolean) {
    if (!can("approval")) return alert("无权限");

    const target = users.find(user => user.id === id);
    if (!target) return;

    saveUsers(
      users.map(user =>
        user.id === id
          ? {
              ...user,
              active: ok,
              status: ok ? "active" : "rejected",
            }
          : user
      )
    );

    addLog(`${ok ? "审批通过" : "拒绝账号"}：${target.username}`);
  }

  function addPasscode() {
    if (!can("passcodes")) return alert("无权限");

    const days = Number(passDays || 0);
    if (days <= 0) return alert("有效天数必须大于 0");

    const selectedServers = passServers.filter(server => hasServer(server));
    if (selectedServers.length === 0) return alert("请选择授权区服");

    const expire = new Date();
    expire.setDate(expire.getDate() + days);

    const code = makeCode();
    const autoUser: User = {
      id: Date.now(),
      account: makeAccount(),
      username: makeAccount(),
      password: makePassword(),
      nickname: passName || `口令用户-${code}`,
      role: "user",
      accountType: "普通用户数据",
      memberType: passMemberType,
      serverNames: selectedServers.length > 0 ? selectedServers : getAdminAvailableServers(),
      active: true,
      status: "active",
      expireTime: expire.toISOString().slice(0, 10),
      permissions: {},
      createdByAdminId: current?.id,
      createdByAdminName: current?.nickname || current?.username,
      sourcePasscode: code,
    };

    const passcode: Passcode = {
      id: Date.now() + 1,
      code,
      name: passName || "未命名口令",
      active: true,
      expireAt: expire.toISOString(),
      serverNames: selectedServers.length > 0 ? selectedServers : getAdminAvailableServers(),
      userId: autoUser.id,
      createdAt: new Date().toLocaleString(),
    };

    saveUsers([...users, autoUser]);
    savePasscodes([passcode, ...passcodes]);

    setPassName("");
    setPassDays("30");
    setPassMemberType("普通会员");

    addLog(`生成口令：${code}`);
    alert(`口令已生成：${code}`);
  }

  function togglePasscodeServerSelection(pass: Passcode, server: string) {
    const currentServers = Array.isArray(pass.serverNames) ? pass.serverNames : [];
    const available = getAdminAvailableServers();

    let nextServers: string[];

    if (server === "__ALL__") {
      nextServers = available;
    } else {
      if (!available.includes(server)) return alert("你没有该区服权限");

      if (currentServers.includes(server)) {
        if (currentServers.length === 1) return alert("至少绑定一个区服");
        nextServers = currentServers.filter(item => item !== server);
      } else {
        nextServers = [...currentServers, server];
      }
    }

    savePasscodes(
      passcodes.map(item =>
        item.id === pass.id ? { ...item, serverNames: nextServers } : item
      )
    );

    addLog(`修改口令绑定区服：${pass.code || pass.name}`);
  }

  function togglePasscode(id: number) {
    savePasscodes(
      passcodes.map(pass =>
        pass.id === id ? { ...pass, active: !pass.active } : pass
      )
    );
    addLog("修改口令状态");
  }

  function kickPasscode(id: number) {
    savePasscodes(
      passcodes.map(pass =>
        pass.id === id
          ? {
              ...pass,
              sessionId: undefined,
              lastLoginAt: undefined,
            }
          : pass
      )
    );
    addLog("踢下线口令");
  }

  function deletePasscode(id: number) {
    if (!confirm("确定删除这个口令吗？")) return;
    savePasscodes(passcodes.filter(pass => pass.id !== id));
    addLog("删除口令");
  }


  const DATA_KEYS = [
    "mhxy_servers",
    "mhxy_categories",
    "mhxy_items",
    "mhxy_users",
    "mhxy_passcodes",
    "mhxy_operation_logs",
    "mhxy_visit_logs",
    "mhxy_calculator_records",
    "mhxy_price_history",
    "mhxy_current_admin",
    "mhxy_current_user",
    "mhxy_current_access",
    "mhxy_active_server",
  ];

  function readStorageJson(key: string, fallback: any = null) {
    try {
      return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
    } catch {
      return fallback;
    }
  }

  function collectFullBackup() {
    const storage: Record<string, any> = {};

    DATA_KEYS.forEach(key => {
      storage[key] = readStorageJson(key, null);
    });

    return {
      appName: "志彬刷子宝",
      version: "V2.5",
      backupType: "full",
      exportTime: new Date().toLocaleString(),
      storage,
      // 兼容旧版导入
      servers,
      categories,
      items,
      users,
      passcodes,
      logs,
      visitLogs,
      priceHistory: readStorageJson("mhxy_price_history", []),
      incomeRecords: readStorageJson("mhxy_calculator_records", []),
    };
  }

  function saveLocalBackups(next: any[]) {
    setLocalBackups(next);
    localStorage.setItem("mhxy_local_backups", JSON.stringify(next));
  }

  function createLocalBackup() {
    const backup = {
      id: Date.now(),
      name: `本地备份-${new Date().toLocaleString()}`,
      createdAt: new Date().toLocaleString(),
      data: collectFullBackup(),
    };

    const next = [backup, ...localBackups].slice(0, 20);
    saveLocalBackups(next);
    addLog("创建本地备份");
    alert("本地备份已创建");
  }

  function restoreLocalBackup(id: number) {
    const target = localBackups.find(item => item.id === id);
    if (!target) return;

    if (!confirm("恢复备份会覆盖当前数据，确定继续吗？")) return;

    restoreBackupData(target.data);
  }

  function deleteLocalBackup(id: number) {
    if (!confirm("确定删除这份本地备份吗？")) return;

    saveLocalBackups(localBackups.filter(item => item.id !== id));
    addLog("删除本地备份");
  }

  function restoreBackupData(data: any) {
    const storage = data.storage || {};

    if (Object.keys(storage).length > 0) {
      Object.entries(storage).forEach(([key, value]) => {
        if (value === null || value === undefined) return;
        saveStateValue(key, value);
      });
    } else {
      localStorage.setItem("mhxy_servers", JSON.stringify(data.servers || ["天府之国"]));
      localStorage.setItem("mhxy_categories", JSON.stringify(data.categories || []));
      localStorage.setItem("mhxy_items", JSON.stringify(data.items || []));
      localStorage.setItem("mhxy_users", JSON.stringify(data.users || []));
      localStorage.setItem("mhxy_passcodes", JSON.stringify(data.passcodes || []));
      localStorage.setItem("mhxy_operation_logs", JSON.stringify(data.logs || []));
      localStorage.setItem("mhxy_visit_logs", JSON.stringify(data.visitLogs || []));
      localStorage.setItem("mhxy_price_history", JSON.stringify(data.priceHistory || []));
      localStorage.setItem("mhxy_calculator_records", JSON.stringify(data.incomeRecords || []));
    }

    addLog("恢复备份数据");
    alert("数据已恢复，请刷新页面");
    window.location.reload();
  }

  function getExpireStatus(value: any) {
    if (!value || value === "-" || value === "永久") return "永久";
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return "未设置";
    const today = new Date();
    const diff = Math.ceil((date.getTime() - today.getTime()) / 86400000);
    if (diff < 0) return `已过期 ${Math.abs(diff)} 天`;
    if (diff === 0) return "今天到期";
    return `${diff} 天后到期`;
  }

  function addDaysToDate(value: any, days: number) {
    const now = new Date();
    const current = value && value !== "-" && value !== "永久" ? new Date(String(value)) : now;
    const base = Number.isNaN(current.getTime()) || current < now ? now : current;
    base.setDate(base.getDate() + days);
    return base.toISOString().slice(0, 10);
  }

  function extendUserExpire(id: number, days: number) {
    saveUsers(
      users.map(user =>
        user.id === id
          ? {
              ...user,
              active: true,
              status: "active",
              expireTime: days >= 99999 ? "永久" : addDaysToDate(user.expireTime, days),
            }
          : user
      )
    );
    addLog(`延长账号会员：${days >= 99999 ? "永久" : `${days}天`}`);
  }

  function extendPasscodeExpire(id: number, days: number) {
    savePasscodes(
      passcodes.map(pass =>
        pass.id === id
          ? {
              ...pass,
              active: true,
              expireAt:
                days >= 99999
                  ? new Date("2099-12-31").toISOString()
                  : new Date(addDaysToDate(pass.expireAt, days)).toISOString(),
            }
          : pass
      )
    );
    addLog(`延长口令有效期：${days >= 99999 ? "永久" : `${days}天`}`);
  }

  function disableExpiredUsersAndPasscodes() {
    const today = new Date();

    const nextUsers = users.map(user => {
      if (user.role === "superadmin") return user;
      if (!user.expireTime || user.expireTime === "-" || user.expireTime === "永久") return user;

      const date = new Date(user.expireTime);
      if (!Number.isNaN(date.getTime()) && date < today) {
        return { ...user, active: false };
      }

      return user;
    });

    const nextPasscodes = passcodes.map(pass => {
      const date = new Date(pass.expireAt);
      if (!Number.isNaN(date.getTime()) && date < today) {
        return { ...pass, active: false, sessionId: undefined };
      }
      return pass;
    });

    saveUsers(nextUsers);
    savePasscodes(nextPasscodes);
    addLog("执行会员/口令到期检查");
    alert("到期检查完成，已自动禁用过期账号和口令");
  }


  const currentServerCategories = normalizeCategorySort(categories.filter(category => category.serverName === activeServer));

  const currentServerItems = normalizeItemSort(items.filter(item => {
    const serverOk = (item.serverName || "天府之国") === activeServer;
    const categoryOk =
      activeItemCategory === "全部分类" ||
      item.category === activeItemCategory;

    return serverOk && categoryOk;
  }));

  const priceHistoryRows = useMemo(() => {
    const rows = readStorageJson("mhxy_price_history", []);
    const key = historyKeyword.trim().toLowerCase();

    return (Array.isArray(rows) ? rows : [])
      .filter(row => {
        const serverOk = isSuperAdmin ? true : hasServer(row.serverName || "天府之国");
        const activeOk = row.serverName === activeServer;
        const keyOk =
          !key ||
          String(row.itemName || "").toLowerCase().includes(key) ||
          String(row.category || "").toLowerCase().includes(key);

        return serverOk && activeOk && keyOk;
      })
      .sort((a, b) => String(b.date || b.time || "").localeCompare(String(a.date || a.time || "")))
      .slice(0, 200);
  }, [items, activeServer, historyKeyword, isSuperAdmin, current]);

  function restorePriceFromHistory(row: any) {
    if (!confirm(`确定恢复 ${row.itemName} 的历史价格吗？`)) return;

    saveItems(
      items.map(item =>
        item.id === row.itemId && item.serverName === row.serverName
          ? {
              ...item,
              merchantBuy: Number(row.merchantBuy || 0),
              merchantSell: Number(row.merchantSell || 0),
            }
          : item
      )
    );

    addLog(`恢复历史价格：${row.serverName} / ${row.itemName}`);
    alert("历史价格已恢复");
  }

  function clearPriceHistoryForServer() {
    if (!confirm(`确定清空 ${activeServer} 的价格历史吗？`)) return;

    const rows = readStorageJson("mhxy_price_history", []);
    const next = Array.isArray(rows)
      ? rows.filter((row: any) => row.serverName !== activeServer)
      : [];

    saveStateValue("mhxy_price_history", next);
    addLog(`清空价格历史：${activeServer}`);
    alert("当前区服价格历史已清空，请刷新页面");
  }

  function exportData() {
    const data = collectFullBackup();

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mhxy-full-backup-${todayCN()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    addLog("导出完整数据备份");
  }


  function importData(file: File) {
    if (!confirm("导入会覆盖当前数据，确定继续吗？")) return;

    const reader = new FileReader();

    reader.onload = event => {
      try {
        const data = JSON.parse(String(event.target?.result || ""));

        localStorage.setItem("mhxy_servers", JSON.stringify(data.servers || ["天府之国"]));
        localStorage.setItem("mhxy_categories", JSON.stringify(data.categories || []));
        localStorage.setItem("mhxy_items", JSON.stringify(data.items || []));
        localStorage.setItem("mhxy_users", JSON.stringify(data.users || []));
        localStorage.setItem("mhxy_passcodes", JSON.stringify(data.passcodes || []));
        localStorage.setItem("mhxy_operation_logs", JSON.stringify(data.logs || []));

        alert("导入成功");
        location.reload();
      } catch {
        alert("导入失败");
      }
    };

    reader.readAsText(file);
  }

  const pendingUsers = users.filter(user => {
    if (user.status !== "pending") return false;
    if (isSuperAdmin) return user.role !== "superadmin";

    return (
      user.createdByAdminId === current?.id ||
      user.createdBy === current?.username ||
      user.createdByAdminName === current?.username ||
      user.createdByAdminName === current?.nickname
    );
  });
  const admins = users.filter(user => user.role === "admin");
  const visiblePasscodes = isSuperAdmin
    ? passcodes
    : passcodes.filter((pass: any) => {
        return (
          pass.createdByAdminId === current?.id ||
          pass.createdByAdminName === current?.username ||
          pass.createdByAdminName === current?.nickname
        );
      });


  function visitDate(log: any) {
    if (log.date) return String(log.date);
    const date = new Date(log.time);
    if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
    return "";
  }

  function startOfWeekDateKey() {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const day = d.getDay() || 7;
    d.setDate(d.getDate() - day + 1);
    return d.toISOString().slice(0, 10);
  }

  function countBy(list: any[], keyGetter: (item: any) => string) {
    const map: Record<string, number> = {};
    list.forEach(item => {
      const key = keyGetter(item) || "未知";
      map[key] = (map[key] || 0) + 1;
    });
    return Object.entries(map).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  }

  const statsAllowedServers = useMemo(() => {
    if (!current) return [];
    if (isSuperAdmin) return servers;
    return servers.filter(server => current.serverNames?.includes(server));
  }, [current, servers, isSuperAdmin]);

  const selectedStatsServer = statsServer === "当前区服" ? activeServer : statsServer;

  const visibleVisitLogs = useMemo(() => {
    if (!current) return [];
    const allowed = isSuperAdmin ? servers : statsAllowedServers;
    return visitLogs.filter(log => {
      const server = log.serverName || "天府之国";
      if (statsServer === "全部区服") return isSuperAdmin ? true : allowed.includes(server);
      return server === selectedStatsServer;
    });
  }, [visitLogs, current, isSuperAdmin, servers, statsAllowedServers, statsServer, selectedStatsServer]);

  const todayKeyForStats = todayCN();
  const weekStartKeyForStats = startOfWeekDateKey();

  const todayVisitCount = visibleVisitLogs.filter(log => visitDate(log) === todayKeyForStats).length;
  const weekVisitCount = visibleVisitLogs.filter(log => visitDate(log) >= weekStartKeyForStats).length;
  const totalVisitCount = visibleVisitLogs.length;

  const popularPages = countBy(visibleVisitLogs.filter(log => log.type === "page_view"), log => log.page || "未知页面").slice(0, 10);

  const popularServers = countBy(
    visitLogs.filter(log => isSuperAdmin || statsAllowedServers.includes(log.serverName || "天府之国")),
    log => log.serverName || "天府之国"
  ).slice(0, 10);

  const popularItems = countBy(visibleVisitLogs.filter(log => log.type === "item_click"), log => log.itemName || "未知物品").slice(0, 20);

  function clearVisitLogs() {
    if (!isSuperAdmin) return alert("只有超级管理员可以清空统计数据");
    if (!confirm("确定清空全部运营统计数据吗？")) return;
    setVisitLogs([]);
    localStorage.setItem("mhxy_visit_logs", JSON.stringify([]));
    addLog("清空运营统计数据");
  }


  if (!current) {
    return (
      <main className="container" style={{ paddingTop: 32 }}>
        <div className="card">
          <h1>权限验证中...</h1>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-shell">
      <aside className="admin-side">
        <h2>后台管理</h2>

        <p style={{ color: "#cbd5e1" }}>
          当前身份：{isSuperAdmin ? "超级管理员" : "管理员"}
        </p>

        <div style={{ margin: "16px 0" }}>
          <label style={{ color: "#cbd5e1", display: "block", marginBottom: 6 }}>
            当前区服
          </label>
          <select value={activeServer} onChange={e => changeServer(e.target.value)}>
            {allowedServers.map(server => (
              <option key={server} value={server}>
                {server}
              </option>
            ))}
          </select>
        </div>

        <div className="admin-nav">
          {can("items") && <button className={module === "items" ? "btn" : "btn secondary"} onClick={() => setModule("items")}>物品管理</button>}
          {can("members") && <button className={module === "members" ? "btn" : "btn secondary"} onClick={() => setModule("members")}>会员数据管理</button>}
          {can("servers") && <button className={module === "servers" ? "btn" : "btn secondary"} onClick={() => setModule("servers")}>服务器管理</button>}
          {isSuperAdmin && <button className={module === "permissions" ? "btn" : "btn secondary"} onClick={() => setModule("permissions")}>管理员权限</button>}
          {can("approval") && <button className={module === "approval" ? "btn" : "btn secondary"} onClick={() => setModule("approval")}>账号审批</button>}
          {can("passcodes") && <button className={module === "passcodes" ? "btn" : "btn secondary"} onClick={() => setModule("passcodes")}>口令管理</button>}
          {can("backup") && <button className={module === "backup" ? "btn" : "btn secondary"} onClick={() => setModule("backup")}>数据备份</button>}
          {can("logs") && <button className={module === "logs" ? "btn" : "btn secondary"} onClick={() => setModule("logs")}>操作记录</button>}
          {can("stats" as PermissionKey) && <button className={module === "stats" ? "btn" : "btn secondary"} onClick={() => setModule("stats")}>运营统计中心</button>}
        </div>

        {module === "items" && can("items") && (
          <>
            <h3 style={{ marginTop: 32 }}>物品分类</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {currentCategories.length === 0 ? (
                <p style={{ color: "#98a2b3" }}>当前区服暂无分类</p>
              ) : (
                currentCategories.map(cat => (
                  <button
                    key={cat.id}
                    className={activeCategory === cat.name ? "btn" : "btn secondary"}
                    onClick={() => {
                      setActiveCategory(cat.name);
                      setItemCategory(cat.name);
                    }}
                  >
                    {cat.name}
                  </button>
                ))
              )}
            </div>

            {activeCategory && (
              <button
                className="btn danger"
                style={{ marginTop: 24 }}
                onClick={() => deleteCategory(activeCategory)}
              >
                删除当前分类
              </button>
            )}
          </>
        )}
      
        <button
          className="btn danger"
          style={{ width: "100%", marginTop: 12 }}
          onClick={logoutAdmin}
        >
          退出登录
        </button>

      </aside>

      <section className="admin-main">
        {module === "none" && (
          <div className="card">
            <h1>暂无后台权限</h1>
            <p className="muted">请联系超级管理员开通权限。</p>
          </div>
        )}

        {module === "items" && can("items") && (
          <>
            <h1>物品管理 · {activeServer}</h1>

            <div className="grid-2">
              <div className="card">
                <h2>新建分类</h2>
                <input className="input" placeholder="分类名称" value={newCategory} onChange={e => setNewCategory(e.target.value)} />
                <button className="btn" style={{ marginTop: 16, width: "100%" }} onClick={addCategory}>
                  保存分类到 {activeServer}
                </button>
              </div>

              <div className="card">
                <h2>录入物品</h2>
                <div className="grid">
                  <input className="input" placeholder="物品名称" value={itemName} onChange={e => setItemName(e.target.value)} />
                  <select value={itemCategory} onChange={e => setItemCategory(e.target.value)}>
                    <option value="">请选择分类</option>
                    {currentCategories.map(cat => (
                      <option key={`${cat.serverName}-${cat.id}`} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                  <input className="input" type="number" placeholder="商人收" value={merchantBuy} onChange={e => setMerchantBuy(e.target.value)} />
                  <input className="input" type="number" placeholder="商人出" value={merchantSell} onChange={e => setMerchantSell(e.target.value)} />
                  <button className="btn" onClick={addItem}>保存物品</button>
                </div>
              </div>
            </div>

            
            
            <div className="card" style={{ marginTop: 24 }}>
              <h2>表格批量录入 / 更新价格</h2>
              <p className="muted">
                可下载当前区服/当前分类的价格表，用 Excel 或 WPS 填写后保存后直接上传即可批量更新物品价格。
                表格会按 ID 优先匹配；没有 ID 时按“区服 + 分类 + 物品名称”匹配。不存在的物品会自动新增。
              </p>

              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <button className="btn" onClick={downloadItemPriceTemplate}>
                  下载 Excel 价格填写表
                </button>

                <label className="btn secondary" style={{ cursor: "pointer" }}>
                  上传 Excel 表并更新
                  <input
                    type="file"
                    accept=".xls,.html,.csv,text/csv,application/vnd.ms-excel"
                    style={{ display: "none" }}
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) importItemPriceTemplate(file);
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
              </div>

              <p className="muted" style={{ marginTop: 12 }}>
                注意：请不要修改表头。若用 Excel 编辑，保存时请选择 Excel/WPS 表格（.xls）或 CSV UTF-8 格式。
              </p>
            </div>

<div className="card" style={{ marginTop: 24 }}>
              <h2>物品列表分类筛选</h2>
              <p className="muted">点击分类后，下方物品列表只显示当前分类的物品。</p>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  className={activeItemCategory === "全部分类" ? "btn" : "btn secondary"}
                  onClick={() => {
                    setActiveItemCategory("全部分类");
                    setActiveCategory("");
                  }}
                >
                  全部分类
                </button>

                {currentServerCategories.map(category => (
                  <button
                    key={`${category.serverName}-${category.id}`}
                    className={activeItemCategory === category.name ? "btn" : "btn secondary"}
                    onClick={() => {
                      setActiveItemCategory(category.name);
                      setActiveCategory(category.name);
                    }}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            </div>

<div className="card" style={{ marginTop: 24 }}>
              <h2>物品列表</h2>
              {currentServerItems.length === 0 ? (
                <p className="muted">当前分类暂无物品。</p>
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
                        <th>排序</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {normalizeItemSort(currentServerItems).map(item => (
                        <tr key={`${item.serverName}-${item.id}`}>
                          <td>{item.serverName}</td>
                          <td>
                            <select value={item.category} onChange={e => updateItem(item.id, "category", e.target.value)}>
                              {currentCategories.map(cat => <option key={`${cat.serverName}-${cat.id}`} value={cat.name}>{cat.name}</option>)}
                            </select>
                          </td>
                          <td><input className="input" value={item.name} onChange={e => updateItem(item.id, "name", e.target.value)} /></td>
                          <td><input className="input" type="number" value={item.merchantBuy} onChange={e => updateItem(item.id, "merchantBuy", e.target.value)} /></td>
                          <td><input className="input" type="number" value={item.merchantSell} onChange={e => updateItem(item.id, "merchantSell", e.target.value)} /></td>
                          <td>{itemUpdatedDate(item)}</td>
                          <td>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button className="btn secondary" onClick={() => moveItem(item.id, "up")}>↑</button>
                              <button className="btn secondary" onClick={() => moveItem(item.id, "down")}>↓</button>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button className="btn" onClick={saveItemChanges}>保存</button>
                              <button className="btn danger" onClick={() => deleteItem(item.id)}>删除</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>


<div className="card" style={{ marginTop: 24 }}>
              <h2>价格修改历史 · {activeServer}</h2>
              <p className="muted">
                保存物品数据时会自动记录当天价格。这里可以查看历史价格，并一键恢复某个物品的历史价格。
              </p>

              <div className="grid">
                <input
                  className="input"
                  placeholder="搜索物品 / 分类"
                  value={historyKeyword}
                  onChange={e => setHistoryKeyword(e.target.value)}
                />

                <button className="btn danger" onClick={clearPriceHistoryForServer}>
                  清空当前区服价格历史
                </button>
              </div>

              {priceHistoryRows.length === 0 ? (
                <p className="muted" style={{ marginTop: 16 }}>暂无价格历史。保存物品数据后会自动生成记录。</p>
              ) : (
                <div className="table-wrap" style={{ marginTop: 16 }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>日期</th>
                        <th>区服</th>
                        <th>分类</th>
                        <th>物品</th>
                        <th>商人收</th>
                        <th>商人出</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {priceHistoryRows.map((row: any) => (
                        <tr key={`${row.id}-${row.itemId}-${row.date}`}>
                          <td>{row.date || row.time}</td>
                          <td>{row.serverName}</td>
                          <td>{row.category}</td>
                          <td><strong>{row.itemName}</strong></td>
                          <td>{row.merchantBuy} 万</td>
                          <td>{row.merchantSell} 万</td>
                          <td>
                            <button className="btn secondary" onClick={() => restorePriceFromHistory(row)}>
                              恢复此价格
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </>
        )}


            
        {module === "members" && can("members") && (
          <>
            <h1>会员数据管理 · {activeServer}</h1>

            <div className="card">
              <h2>新增账号 / 用户数据</h2>
              <div className="grid">
                <input className="input" placeholder="登录账号" value={userAccount} onChange={e => setUserAccount(e.target.value)} />
                <input className="input" placeholder="登录密码" value={userPassword} onChange={e => setUserPassword(e.target.value)} />
                <input className="input" placeholder="昵称" value={userNickname} onChange={e => setUserNickname(e.target.value)} />
                <select value={userRole} onChange={e => setUserRole(e.target.value as "admin" | "user")}>
                  <option value="user">普通用户数据</option>
                  {isSuperAdmin && <option value="admin">管理员</option>}
                </select>
                <select value={userMemberType} onChange={e => setUserMemberType(e.target.value)} disabled={userRole === "admin"}>
                  {MEMBER_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </select>
                <input className="input" placeholder="到期时间，例如 2026-07-01" value={userExpireTime} onChange={e => setUserExpireTime(e.target.value)} />
              </div>

              <div className="card" style={{ marginTop: 16 }}>
                <h3>绑定区服</h3>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    className={isAllServersSelected(userServers) ? "btn" : "btn secondary"}
                    onClick={() => toggleServer(userServers, "__ALL__", setUserServers)}
                  >
                    绑定所有区服
                  </button>

                  {getAdminAvailableServers().map(server => (
                    <button key={server} className={userServers.includes(server) ? "btn" : "btn secondary"} onClick={() => toggleServer(userServers, server, setUserServers)}>
                      {server}
                    </button>
                  ))}
                </div>
              </div>

              <button className="btn" style={{ marginTop: 16 }} onClick={addUser}>新增账号</button>
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>筛选用户</h2>
              <div className="grid">
                <select value={filterServer} onChange={e => setFilterServer(e.target.value)}>
                  <option value="当前区服">当前区服</option>
                  <option value="全部服务器">全部可见服务器</option>
                  {allowedServers.map(server => <option key={server} value={server}>{server}</option>)}
                </select>
                <select value={filterMemberType} onChange={e => setFilterMemberType(e.target.value)}>
                  <option value="全部类型">全部类型</option>
                  {MEMBER_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </select>
                <select value={filterAccountType} onChange={e => setFilterAccountType(e.target.value)}>
                  <option value="全部身份">全部身份</option>
                  {ACCOUNT_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </select>
                <input className="input" placeholder="搜索账号 / 昵称" value={keyword} onChange={e => setKeyword(e.target.value)} />
              </div>
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>会员到期系统</h2>
              <p className="muted">
                可以一键检查过期账号和口令。过期后会自动禁用账号或口令，并踢下线对应口令。
              </p>
              <button className="btn danger" onClick={disableExpiredUsersAndPasscodes}>
                执行会员/口令到期检查
              </button>
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>账号列表</h2>
              {filteredUsers.length === 0 ? (
                <p className="muted">暂无账号。</p>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>账号</th>
                        <th>密码</th>
                        <th>昵称</th>
                        <th>身份</th>
                        <th>类型</th>
                        <th>区服</th>
                        <th>状态</th>
                        <th>审批</th>
                        <th>到期</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map(user => (
                        <tr key={user.id}>
                          <td>{user.id}</td>
                          <td><input className="input" value={user.username} disabled={user.role === "superadmin"} onChange={e => updateUser(user.id, "username", e.target.value)} /></td>
                          <td><input className="input" value={user.password} disabled={user.role === "superadmin"} onChange={e => updateUser(user.id, "password", e.target.value)} /></td>
                          <td><input className="input" value={user.nickname} disabled={user.role === "superadmin"} onChange={e => updateUser(user.id, "nickname", e.target.value)} /></td>
                          <td>
                            <select value={user.accountType || "普通用户数据"} disabled={user.role === "superadmin" || !isSuperAdmin} onChange={e => updateUser(user.id, "accountType", e.target.value)}>
                              {ACCOUNT_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                            </select>
                          </td>
                          <td>
                            <select value={user.memberType || "普通会员"} disabled={user.role === "superadmin"} onChange={e => updateUser(user.id, "memberType", e.target.value)}>
                              {MEMBER_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                            </select>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button
                                className={isAllServersSelected(user.serverNames || []) ? "btn" : "btn secondary"}
                                onClick={() => toggleUserServerSelection(user, "__ALL__")}
                              >
                                绑定所有区服
                              </button>

                              {getAdminAvailableServers().map(server => (
                                <button
                                  key={server}
                                  className={(user.serverNames || []).includes(server) ? "btn" : "btn secondary"}
                                  onClick={() => toggleUserServerSelection(user, server)}
                                >
                                  {server}
                                </button>
                              ))}
                            </div>
                            <div className="muted" style={{ marginTop: 6 }}>
                              已绑定：{(user.serverNames || []).join("、") || "未绑定"}
                            </div>
                          </td>
                          <td>
                            <select value={user.active ? "active" : "disabled"} disabled={user.role === "superadmin"} onChange={e => updateUser(user.id, "active", e.target.value === "active")}>
                              <option value="active">启用</option>
                              <option value="disabled">禁用</option>
                            </select>
                          </td>
                          <td>{user.status === "pending" ? "待审批" : user.status === "rejected" ? "已拒绝" : "已通过"}</td>
                          <td>
                            <input
                              className="input"
                              value={user.expireTime || "-"}
                              disabled={user.role === "superadmin"}
                              onChange={e => updateUser(user.id, "expireTime", e.target.value)}
                            />
                            <div className="muted" style={{ marginTop: 6 }}>
                              {getExpireStatus(user.expireTime)}
                            </div>
                            {user.role !== "superadmin" && (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                                <button className="btn secondary" onClick={() => extendUserExpire(user.id, 30)}>+30天</button>
                                <button className="btn secondary" onClick={() => extendUserExpire(user.id, 90)}>+90天</button>
                                <button className="btn secondary" onClick={() => extendUserExpire(user.id, 365)}>+1年</button>
                                <button className="btn secondary" onClick={() => extendUserExpire(user.id, 99999)}>永久</button>
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button className="btn" disabled={user.role === "superadmin"} onClick={() => saveUser(user)}>保存</button>
                              <button className="btn danger" disabled={user.role === "superadmin"} onClick={() => deleteUser(user.id)}>删除</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {module === "servers" && can("servers") && (
          <>
            <h1>服务器管理</h1>
            <div className="card">
              <h2>新增服务器</h2>
              <div className="grid">
                <input className="input" placeholder="服务器名称" value={newServer} onChange={e => setNewServer(e.target.value)} />

                <select value={copySourceServer} onChange={e => setCopySourceServer(e.target.value)}>
                  <option value="">不复制物品库，创建空服务器</option>
                  {getAdminAvailableServers().map(server => (
                    <option key={server} value={server}>
                      复制 {server} 的物品库结构
                    </option>
                  ))}
                </select>

                <p className="muted" style={{ gridColumn: "1 / -1", margin: 0 }}>
                  复制物品库只会复制分类和物品名称，价格会重置为 0，需要重新录入。
                </p>
                <button className="btn" onClick={addServer}>新增服务器</button>
              </div>
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>服务器列表</h2>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>服务器</th><th>用户数量</th><th>物品数量</th><th>操作</th></tr></thead>
                  <tbody>
                    {servers.map(server => (
                      <tr key={server}>
                        <td>{server}</td>
                        <td>{server === activeServer ? "当前区服" : "-"}</td>
                        <td>
                          <button className="btn danger" onClick={() => deleteServer(server)}>删除</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {module === "permissions" && isSuperAdmin && (
          <>
            <h1>管理员权限</h1>
            <div className="card">
              {admins.length === 0 ? <p className="muted">暂无管理员。</p> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>管理员</th>
                        <th>区服</th>
                        {PERMISSIONS.map(item => <th key={item.key}>{item.label}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {admins.map(admin => {
                        const perms = normalizePerms(admin);
                        return (
                          <tr key={admin.id}>
                            <td><strong>{admin.nickname}</strong><div className="muted">{admin.username}</div></td>
                            <td>{(admin.serverNames || []).join("、")}</td>
                            {PERMISSIONS.map(item => (
                              <td key={item.key}>
                                <input type="checkbox" checked={perms[item.key] === true} onChange={e => updatePermission(admin.id, item.key, e.target.checked)} />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {module === "approval" && can("approval") && (
          <>
            <h1>账号审批</h1>
            <div className="card">
              {pendingUsers.length === 0 ? <p className="muted">暂无待审批账号。</p> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>账号</th><th>昵称</th><th>身份</th><th>区服</th><th>创建人</th><th>操作</th></tr></thead>
                    <tbody>
                      {pendingUsers.map(user => (
                        <tr key={user.id}>
                          <td>{user.username}</td>
                          <td>{user.nickname}</td>
                          <td>{user.accountType}</td>
                          <td>{(user.serverNames || []).join("、")}</td>
                          <td>{user.createdByAdminName || "-"}</td>
                          <td>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button className="btn" onClick={() => approveUser(user.id, true)}>通过</button>
                              <button className="btn danger" onClick={() => approveUser(user.id, false)}>拒绝</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {module === "passcodes" && can("passcodes") && (
          <>
            <h1>口令管理</h1>
            <div className="card">
              <h2>生成访问口令</h2>
              <div className="grid">
                <input className="input" placeholder="口令备注" value={passName} onChange={e => setPassName(e.target.value)} />
                <input className="input" type="number" placeholder="有效天数" value={passDays} onChange={e => setPassDays(e.target.value)} />
                <select value={passMemberType} onChange={e => setPassMemberType(e.target.value)}>
                  {MEMBER_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                </select>
              </div>

              <div className="card" style={{ marginTop: 16 }}>
                <h3>授权区服</h3>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    className={isAllServersSelected(passServers) ? "btn" : "btn secondary"}
                    onClick={() => toggleServer(passServers, "__ALL__", setPassServers)}
                  >
                    绑定所有区服
                  </button>

                  {getAdminAvailableServers().map(server => (
                    <button key={server} className={passServers.includes(server) ? "btn" : "btn secondary"} onClick={() => toggleServer(passServers, server, setPassServers)}>{server}</button>
                  ))}
                </div>
              </div>

              <button className="btn" style={{ marginTop: 16 }} onClick={addPasscode}>生成口令并绑定用户</button>
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>口令列表</h2>
              {visiblePasscodes.length === 0 ? <p className="muted">暂无口令。</p> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>备注</th><th>口令</th><th>区服</th><th>状态</th><th>有效期</th><th>登录状态</th><th>操作</th></tr></thead>
                    <tbody>
                      {visiblePasscodes.map(pass => (
                        <tr key={pass.id}>
                          <td>{pass.name}</td>
                          <td><strong>{pass.code}</strong></td>
                          <td>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button
                                className={isAllServersSelected(pass.serverNames || []) ? "btn" : "btn secondary"}
                                onClick={() => togglePasscodeServerSelection(pass, "__ALL__")}
                              >
                                绑定所有区服
                              </button>

                              {getAdminAvailableServers().map(server => (
                                <button
                                  key={server}
                                  className={(pass.serverNames || []).includes(server) ? "btn" : "btn secondary"}
                                  onClick={() => togglePasscodeServerSelection(pass, server)}
                                >
                                  {server}
                                </button>
                              ))}
                            </div>
                            <div className="muted" style={{ marginTop: 6 }}>
                              已绑定：{(pass.serverNames || []).join("、") || "未绑定"}
                            </div>
                          </td>
                          <td>{pass.active ? "启用" : "禁用"}</td>
                          <td>
                            <div>{new Date(pass.expireAt).toLocaleString()}</div>
                            <div className="muted">{getExpireStatus(pass.expireAt)}</div>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                              <button className="btn secondary" onClick={() => extendPasscodeExpire(pass.id, 30)}>+30天</button>
                              <button className="btn secondary" onClick={() => extendPasscodeExpire(pass.id, 90)}>+90天</button>
                              <button className="btn secondary" onClick={() => extendPasscodeExpire(pass.id, 365)}>+1年</button>
                              <button className="btn secondary" onClick={() => extendPasscodeExpire(pass.id, 99999)}>永久</button>
                            </div>
                          </td>
                          <td>{pass.sessionId ? "已登录" : "未登录"}</td>
                          <td>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              <button className="btn secondary" onClick={() => togglePasscode(pass.id)}>{pass.active ? "禁用" : "启用"}</button>
                              <button className="btn secondary" onClick={() => kickPasscode(pass.id)}>踢下线</button>
                              <button className="btn danger" onClick={() => deletePasscode(pass.id)}>删除</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {module === "backup" && can("backup") && (
          <>
            <h1>数据备份中心</h1>

            <div className="grid-2">
              <div className="card">
                <h2>导出完整备份</h2>
                <p className="muted">
                  导出服务器、分类、物品、价格历史、用户、口令、收益记录、访问统计和操作日志。
                </p>
                <button className="btn" onClick={exportData}>导出完整备份</button>
              </div>

              <div className="card">
                <h2>导入备份</h2>
                <p className="muted">导入会覆盖当前数据，请先确认文件正确。</p>
                <input
                  className="input"
                  type="file"
                  accept=".json"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) importData(file);
                  }}
                />
              </div>
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>本地备份</h2>
              <p className="muted">
                本地备份会保存在当前浏览器里，适合修改价格或权限前先临时保存一份。正式运营仍建议每天导出 JSON 文件。
              </p>

              <button className="btn" onClick={createLocalBackup}>创建本地备份</button>

              {localBackups.length === 0 ? (
                <p className="muted" style={{ marginTop: 16 }}>暂无本地备份。</p>
              ) : (
                <div className="table-wrap" style={{ marginTop: 16 }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>备份名称</th>
                        <th>创建时间</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {localBackups.map(backup => (
                        <tr key={backup.id}>
                          <td>{backup.name}</td>
                          <td>{backup.createdAt}</td>
                          <td>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              <button className="btn secondary" onClick={() => restoreLocalBackup(backup.id)}>恢复</button>
                              <button className="btn danger" onClick={() => deleteLocalBackup(backup.id)}>删除</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>备份建议</h2>
              <p className="muted">
                建议每天收工前导出一次完整备份，文件名类似 mhxy-full-backup-2026-06-12.json。
                未来升级 MySQL 数据库时，可以用这个备份文件迁移数据。
              </p>
            </div>
          </>
        )}



        {module === "stats" && can("stats" as PermissionKey) && (
          <>
            <h1>运营统计中心</h1>

            <div className="card">
              <h2>统计区服</h2>
              <p className="muted">超级管理员可以查看全部区服；管理员只能查看自己授权区服。商品点击榜会根据当前选择区服单独统计。</p>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                <button className={statsServer === "当前区服" ? "btn" : "btn secondary"} onClick={() => setStatsServer("当前区服")}>
                  当前区服：{activeServer}
                </button>

                {isSuperAdmin && (
                  <button className={statsServer === "全部区服" ? "btn" : "btn secondary"} onClick={() => setStatsServer("全部区服")}>
                    全部区服
                  </button>
                )}

                {statsAllowedServers.map(server => (
                  <button key={server} className={statsServer === server ? "btn" : "btn secondary"} onClick={() => setStatsServer(server)}>
                    {server}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid" style={{ marginTop: 24 }}>
              <div className="card"><div className="muted">今日访问</div><h2>{todayVisitCount}</h2></div>
              <div className="card"><div className="muted">本周访问</div><h2>{weekVisitCount}</h2></div>
              <div className="card"><div className="muted">累计访问</div><h2>{totalVisitCount}</h2></div>
            </div>

            <div className="grid-2" style={{ marginTop: 24 }}>
              <div className="card">
                <h2>热门页面 TOP10</h2>
                {popularPages.length === 0 ? <p className="muted">暂无页面访问数据。</p> : (
                  <div className="table-wrap"><table className="table"><thead><tr><th>排名</th><th>页面</th><th>访问次数</th></tr></thead><tbody>
                    {popularPages.map((item, index) => <tr key={item.name}><td>{index + 1}</td><td>{item.name}</td><td>{item.count}</td></tr>)}
                  </tbody></table></div>
                )}
              </div>

              <div className="card">
                <h2>热门区服 TOP10</h2>
                {popularServers.length === 0 ? <p className="muted">暂无区服访问数据。</p> : (
                  <div className="table-wrap"><table className="table"><thead><tr><th>排名</th><th>区服</th><th>访问次数</th></tr></thead><tbody>
                    {popularServers.map((item, index) => <tr key={item.name}><td>{index + 1}</td><td>{item.name}</td><td>{item.count}</td></tr>)}
                  </tbody></table></div>
                )}
              </div>
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>{statsServer === "全部区服" ? "全部区服 · 商品点击榜" : `${selectedStatsServer} · 商品点击榜`}</h2>
              {popularItems.length === 0 ? <p className="muted">暂无商品点击数据。用户点击首页物价明细、涨幅榜或物价库后会开始记录。</p> : (
                <div className="table-wrap"><table className="table"><thead><tr><th>排名</th><th>商品</th><th>点击次数</th></tr></thead><tbody>
                  {popularItems.map((item, index) => <tr key={item.name}><td>{index + 1}</td><td>{item.name}</td><td>{item.count}</td></tr>)}
                </tbody></table></div>
              )}
            </div>

            <div className="card" style={{ marginTop: 24 }}>
              <h2>统计管理</h2>
              <p className="muted">当前统计数据保存在浏览器 localStorage 中，后续升级数据库时可以迁移到 visit_logs 表。</p>
              {isSuperAdmin && <button className="btn danger" onClick={clearVisitLogs}>清空全部统计数据</button>}
            </div>
          </>
        )}


        {module === "logs" && can("logs") && (
          <>
            <h1>操作记录</h1>
            <div className="card">
              {logs.length === 0 ? <p className="muted">暂无操作记录。</p> : (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>时间</th><th>操作人</th><th>内容</th></tr></thead>
                    <tbody>
                      {logs.map(log => (
                        <tr key={log.id}>
                          <td>{log.time}</td>
                          <td>{log.operatorName}</td>
                          <td>{log.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
