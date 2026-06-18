"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

function isAdminUser(user: any) {
  return user && (user.role === "superadmin" || user.role === "admin");
}

function readJson(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function readAdmin() {
  const admin = readJson("mhxy_current_admin");
  const user = readJson("mhxy_current_user");

  if (isAdminUser(admin)) return admin;
  if (isAdminUser(user)) return user;

  return null;
}

function normalizeCode(value: any) {
  return String(value ?? "").trim().toUpperCase();
}

function normalizePasscode(pass: any) {
  return {
    ...pass,
    code: normalizeCode(pass.code || pass.passcode || pass.key),
    active: pass.active !== false,
    serverNames:
      Array.isArray(pass.serverNames) && pass.serverNames.length > 0
        ? pass.serverNames
        : pass.serverName
        ? [pass.serverName]
        : ["天府之国"],
    expireAt: pass.expireAt || pass.expiresAt || pass.expireTime || "",
  };
}

function clearAdminState() {
  localStorage.removeItem("mhxy_current_admin");
  localStorage.removeItem("mhxy_current_user");
}

function clearAccessState() {
  localStorage.removeItem("mhxy_current_access");
}

export default function AccessGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);

  function verifyAccess(showAlert = false) {
    const admin = readAdmin();

    if (pathname === "/login") {
      setReady(true);
      return true;
    }

    if (pathname.startsWith("/admin")) {
      if (!admin) {
        clearAdminState();
        router.replace("/login");
        return false;
      }

      localStorage.setItem("mhxy_current_admin", JSON.stringify(admin));
      localStorage.setItem("mhxy_current_user", JSON.stringify(admin));
      setReady(true);
      return true;
    }

    // 管理员登录状态存在时，前台免口令
    if (admin) {
      setReady(true);
      return true;
    }

    if (pathname === "/access") {
      setReady(true);
      return true;
    }

    const access = readJson("mhxy_current_access");

    if (!access) {
      clearAccessState();
      router.replace("/access");
      return false;
    }

    const rawPasscodes = JSON.parse(localStorage.getItem("mhxy_passcodes") || "[]");
    const passcodes = Array.isArray(rawPasscodes)
      ? rawPasscodes.map(normalizePasscode).filter((p: any) => p.code)
      : [];

    const matched = passcodes.find(
      item => normalizeCode(item.code) === normalizeCode(access.code)
    );

    if (!matched) {
      clearAccessState();
      router.replace("/access");
      return false;
    }

    if (matched.active === false) {
      if (showAlert) alert("该口令已被禁用，请重新验证口令");
      clearAccessState();
      router.replace("/access");
      return false;
    }

    if (matched.expireAt && new Date(matched.expireAt).getTime() < Date.now()) {
      if (showAlert) alert("该口令已过期，请重新验证口令");
      clearAccessState();
      router.replace("/access");
      return false;
    }

    // 口令被后台踢下线后，matched.sessionId 会被清空或者改变
    if (!matched.sessionId || !access.sessionId || matched.sessionId !== access.sessionId) {
      if (showAlert) alert("该口令已下线或在其他地方登录，请重新验证口令");
      clearAccessState();
      router.replace("/access");
      return false;
    }

    const allowedServers = matched.serverNames || ["天府之国"];
    const activeServer = localStorage.getItem("mhxy_active_server") || access.activeServer || allowedServers[0];

    if (!allowedServers.includes(activeServer)) {
      localStorage.setItem("mhxy_active_server", allowedServers[0] || "天府之国");
    }

    setReady(true);
    return true;
  }

  useEffect(() => {
    setReady(false);

    let cancelled = false;

    const runVerify = () => {
      if (!cancelled) verifyAccess(false);
    };

    if (window.__MHXY_STATE_SYNC_READY) {
      runVerify();
    } else {
      window.addEventListener("mhxy-state-ready", runVerify, { once: true });
      window.setTimeout(runVerify, 1000);
    }

    const timer = window.setInterval(() => {
      verifyAccess(false);
    }, 1500);

    const onFocus = () => verifyAccess(false);
    const onVisibility = () => {
      if (!document.hidden) verifyAccess(false);
    };

    const onStorage = (event: StorageEvent) => {
      if (
        event.key === "mhxy_current_admin" ||
        event.key === "mhxy_current_user" ||
        event.key === "mhxy_current_access" ||
        event.key === "mhxy_passcodes"
      ) {
        verifyAccess(false);
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("storage", onStorage);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("mhxy-state-ready", runVerify);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("storage", onStorage);
    };
  }, [pathname, router]);

  if (!ready) return null;

  return <>{children}</>;
}
