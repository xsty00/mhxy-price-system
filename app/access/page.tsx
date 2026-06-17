"use client";

import { useEffect, useMemo, useState } from "react";
import { pullAllStateFromServer, saveStateValue } from "../clientState";
import { useRouter } from "next/navigation";

function makeSessionId() {
  return (
    "S-" +
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2)
  );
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

export default function AccessPage() {
  const router = useRouter();

  const [code, setCode] = useState("");
  const [selectedServer, setSelectedServer] = useState("");
  const [passcodes, setPasscodes] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function initAccess() {
      await pullAllStateFromServer();
      if (cancelled) return;
    const raw = JSON.parse(localStorage.getItem("mhxy_passcodes") || "[]");
    const fixed = Array.isArray(raw) ? raw.map(normalizePasscode).filter((p: any) => p.code) : [];

    setPasscodes(fixed);
    saveStateValue("mhxy_passcodes", fixed);
    }
    initAccess();
    return () => { cancelled = true; };
  }, []);

  const preview = useMemo(() => {
    const value = normalizeCode(code);
    if (!value) return null;

    return passcodes.find(pass => normalizeCode(pass.code) === value) || null;
  }, [code, passcodes]);

  const availableServers = preview?.serverNames || [];

  async function enterSite() {
    await pullAllStateFromServer();
    const value = normalizeCode(code);

    if (!value) {
      alert("请输入访问口令");
      return;
    }

    const raw = JSON.parse(localStorage.getItem("mhxy_passcodes") || "[]");
    const fixed = Array.isArray(raw) ? raw.map(normalizePasscode).filter((p: any) => p.code) : [];

    const matched = fixed.find(pass => normalizeCode(pass.code) === value);

    if (!matched) {
      alert("口令不存在，请确认后台口令列表里的口令是否一致");
      return;
    }

    if (matched.active === false) {
      alert("该口令已被禁用");
      return;
    }

    if (matched.expireAt && new Date(matched.expireAt).getTime() < Date.now()) {
      alert("该口令已过期");
      return;
    }

    const allowedServers = matched.serverNames || ["天府之国"];
    const server = selectedServer || allowedServers[0];

    if (!allowedServers.includes(server)) {
      alert("该口令无权访问此区服");
      return;
    }

    const sessionId = makeSessionId();

    const next = fixed.map(pass =>
      normalizeCode(pass.code) === value
        ? {
            ...pass,
            sessionId,
            lastLoginAt: new Date().toLocaleString(),
          }
        : pass
    );

    localStorage.setItem("mhxy_passcodes", JSON.stringify(next));

    localStorage.setItem(
      "mhxy_current_access",
      JSON.stringify({
        code: value,
        sessionId,
        serverNames: allowedServers,
        activeServer: server,
        accessUserId: matched.userId || matched.memberId || null,
        enterAt: new Date().toLocaleString(),
      })
    );

    localStorage.setItem("mhxy_active_server", server);

    router.push("/");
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
        <h1>访问口令登录</h1>
        <p className="muted">
          请输入后台生成的访问口令。口令只可访问授权区服。
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <input
            className="input"
            placeholder="请输入访问口令"
            value={code}
            onChange={e => {
              setCode(e.target.value.toUpperCase());
              setSelectedServer("");
            }}
            onKeyDown={e => {
              if (e.key === "Enter") enterSite();
            }}
          />

          {availableServers.length > 0 && (
            <select
              value={selectedServer || availableServers[0]}
              onChange={e => setSelectedServer(e.target.value)}
            >
              {availableServers.map((server: string) => (
                <option key={server} value={server}>
                  {server}
                </option>
              ))}
            </select>
          )}

          <button className="btn" onClick={enterSite}>
            进入网站
          </button>
        </div>
      </div>
    </main>
  );
}
