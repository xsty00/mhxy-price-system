"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { pullAllStateFromServer, pushAllStateToServer, saveStateValue } from "../clientState";

const SUPER_ADMIN = {
  id: 1,
  account: "zb888",
  username: "zb888",
  password: "zb2026@admin",
  nickname: "超级管理员",
  role: "superadmin",
  accountType: "超级管理员",
  memberType: "永久会员",
  serverNames: ["天府之国"],
  active: true,
  status: "active",
  expireTime: "永久",
  permissions: {
    items: true,
    members: true,
    backup: true,
    servers: true,
    passcodes: true,
    approval: true,
    logs: true,
  },
};

function normalizeText(value: any) {
  return String(value ?? "").trim();
}

function normalizeLower(value: any) {
  return normalizeText(value).toLowerCase();
}

function normalizePermissions(user: any) {
  if (user.role === "superadmin" || user.accountType === "超级管理员") {
    return SUPER_ADMIN.permissions;
  }

  if (Array.isArray(user.permissions)) {
    return {
      items: user.permissions.includes("items"),
      members: user.permissions.includes("members"),
      backup: user.permissions.includes("backup"),
      servers: user.permissions.includes("servers"),
      passcodes: user.permissions.includes("passcodes"),
      approval: user.permissions.includes("approval"),
      logs: user.permissions.includes("logs"),
    };
  }

  return user.permissions || {};
}

function normalizeServers(user: any) {
  if (Array.isArray(user.serverNames) && user.serverNames.length > 0) {
    return user.serverNames;
  }

  if (user.serverName) return [user.serverName];

  return ["天府之国"];
}

function normalizeRole(user: any) {
  if (user.role === "superadmin") return "superadmin";
  if (user.role === "admin") return "admin";

  if (user.accountType === "超级管理员") return "superadmin";
  if (user.accountType === "管理员") return "admin";

  return user.role || "user";
}

function seedSuperAdmin() {
  const servers = JSON.parse(localStorage.getItem("mhxy_servers") || "[]");

  if (!Array.isArray(servers) || servers.length === 0) {
    saveStateValue("mhxy_servers", ["天府之国"]);
  }

  const rawUsers = JSON.parse(localStorage.getItem("mhxy_users") || "[]");
  const users = Array.isArray(rawUsers) ? rawUsers : [];

  const others = users.filter((user: any) => {
    const username = normalizeText(user.username);
    const account = normalizeText(user.account);
    return username !== SUPER_ADMIN.username && account !== SUPER_ADMIN.account;
  });

  saveStateValue("mhxy_users", [SUPER_ADMIN, ...others]);
}

export default function LoginPage() {
  const router = useRouter();

  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    pullAllStateFromServer().then(() => {
      seedSuperAdmin();
      pushAllStateToServer();
    });
  }, []);

  async function login() {
    await pullAllStateFromServer();
    seedSuperAdmin();

    const inputAccount = normalizeLower(account);
    const inputPassword = normalizeText(password);

    if (!inputAccount) return alert("请输入管理员账号");
    if (!inputPassword) return alert("请输入密码");

    const users = JSON.parse(localStorage.getItem("mhxy_users") || "[]");
    const list = Array.isArray(users) ? users : [];

    // 先按账号找人，再比对密码。这样不会因为字段不同误判为找不到账号。
    const user = list.find((item: any) => {
      const names = [
        item.username,
        item.account,
        item.nickname,
      ].map(normalizeLower).filter(Boolean);

      return names.includes(inputAccount);
    });

    if (!user) {
      alert("账号不存在，请确认后台会员数据管理里的账号字段");
      return;
    }

    const savedPassword = normalizeText(user.password);

    if (savedPassword !== inputPassword) {
      alert(`密码错误。当前账号是：${user.username || user.account || user.nickname}`);
      return;
    }

    const role = normalizeRole(user);

    if (role !== "superadmin" && role !== "admin") {
      alert("只有管理员和超级管理员可以登录后台");
      return;
    }

    if (user.active === false) {
      alert("该账号已被禁用");
      return;
    }

    if (user.status === "pending") {
      alert("账号正在等待超级管理员审批");
      return;
    }

    if (user.status === "rejected") {
      alert("账号审批未通过");
      return;
    }

    const loginUser = {
      id: user.id || Date.now(),
      account: user.account || user.username || user.nickname,
      username: user.username || user.account || user.nickname,
      password: savedPassword,
      nickname: user.nickname || user.username || user.account,
      role,
      accountType:
        role === "superadmin"
          ? "超级管理员"
          : "管理员",
      memberType: user.memberType || "永久会员",
      serverNames: normalizeServers(user),
      permissions:
        role === "superadmin"
          ? SUPER_ADMIN.permissions
          : normalizePermissions(user),
    };

    localStorage.setItem("mhxy_current_admin", JSON.stringify(loginUser));
    localStorage.setItem("mhxy_current_user", JSON.stringify(loginUser));

    const servers = JSON.parse(localStorage.getItem("mhxy_servers") || '["天府之国"]');

    const firstServer =
      role === "superadmin"
        ? servers[0] || "天府之国"
        : loginUser.serverNames[0] || "天府之国";

    localStorage.setItem("mhxy_active_server", firstServer);

    router.push("/admin");
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#f5f7fb",
        padding: 24,
      }}
    >
      <div className="card" style={{ width: "100%", maxWidth: 460 }}>
        <h1>后台登录</h1>
        <p className="muted">管理员和超级管理员从这里进入后台。</p>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input
            className="input"
            placeholder="管理员账号"
            value={account}
            onChange={e => setAccount(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter") login();
            }}
          />

          <input
            className="input"
            placeholder="密码"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter") login();
            }}
          />

          <button className="btn" onClick={login}>
            登录后台
          </button>
        </div>
      </div>
    </main>
  );
}
