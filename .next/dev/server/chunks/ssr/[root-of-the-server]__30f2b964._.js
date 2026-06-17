module.exports = [
"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/action-async-storage.external.js [external] (next/dist/server/app-render/action-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/action-async-storage.external.js", () => require("next/dist/server/app-render/action-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

const mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),
"[project]/app/AccessGuard.tsx [app-ssr] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "default",
    ()=>AccessGuard
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react-jsx-dev-runtime.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/navigation.js [app-ssr] (ecmascript)");
"use client";
;
;
;
function isAdminUser(user) {
    return user && (user.role === "superadmin" || user.role === "admin");
}
function readJson(key) {
    try {
        return JSON.parse(localStorage.getItem(key) || "null");
    } catch  {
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
function normalizeCode(value) {
    return String(value ?? "").trim().toUpperCase();
}
function normalizePasscode(pass) {
    return {
        ...pass,
        code: normalizeCode(pass.code || pass.passcode || pass.key),
        active: pass.active !== false,
        serverNames: Array.isArray(pass.serverNames) && pass.serverNames.length > 0 ? pass.serverNames : pass.serverName ? [
            pass.serverName
        ] : [
            "天府之国"
        ],
        expireAt: pass.expireAt || pass.expiresAt || pass.expireTime || ""
    };
}
function clearAdminState() {
    localStorage.removeItem("mhxy_current_admin");
    localStorage.removeItem("mhxy_current_user");
}
function clearAccessState() {
    localStorage.removeItem("mhxy_current_access");
}
function AccessGuard({ children }) {
    const pathname = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["usePathname"])();
    const router = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useRouter"])();
    const [ready, setReady] = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useState"])(false);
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
        const passcodes = Array.isArray(rawPasscodes) ? rawPasscodes.map(normalizePasscode).filter((p)=>p.code) : [];
        const matched = passcodes.find((item)=>normalizeCode(item.code) === normalizeCode(access.code));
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
        const allowedServers = matched.serverNames || [
            "天府之国"
        ];
        const activeServer = localStorage.getItem("mhxy_active_server") || access.activeServer || allowedServers[0];
        if (!allowedServers.includes(activeServer)) {
            localStorage.setItem("mhxy_active_server", allowedServers[0] || "天府之国");
        }
        setReady(true);
        return true;
    }
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useEffect"])(()=>{
        setReady(false);
        verifyAccess(false);
        const timer = window.setInterval(()=>{
            verifyAccess(false);
        }, 1500);
        const onFocus = ()=>verifyAccess(false);
        const onVisibility = ()=>{
            if (!document.hidden) verifyAccess(false);
        };
        const onStorage = (event)=>{
            if (event.key === "mhxy_current_admin" || event.key === "mhxy_current_user" || event.key === "mhxy_current_access" || event.key === "mhxy_passcodes") {
                verifyAccess(false);
            }
        };
        window.addEventListener("focus", onFocus);
        document.addEventListener("visibilitychange", onVisibility);
        window.addEventListener("storage", onStorage);
        return ()=>{
            window.clearInterval(timer);
            window.removeEventListener("focus", onFocus);
            document.removeEventListener("visibilitychange", onVisibility);
            window.removeEventListener("storage", onStorage);
        };
    }, [
        pathname,
        router
    ]);
    if (!ready) return null;
    return /*#__PURE__*/ (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["jsxDEV"])(__TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2d$jsx$2d$dev$2d$runtime$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["Fragment"], {
        children: children
    }, void 0, false);
}
}),
"[project]/app/VisitTracker.tsx [app-ssr] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "addVisitLog",
    ()=>addVisitLog,
    "default",
    ()=>VisitTracker,
    "getActiveServer",
    ()=>getActiveServer,
    "trackItemClick",
    ()=>trackItemClick
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/dist/server/route-modules/app-page/vendored/ssr/react.js [app-ssr] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/navigation.js [app-ssr] (ecmascript)");
"use client";
;
;
function readJson(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
    } catch  {
        return fallback;
    }
}
function pageName(pathname) {
    if (pathname === "/") return "首页";
    if (pathname.startsWith("/prices")) return "物价库";
    if (pathname.startsWith("/calculator")) return "收益计算器";
    if (pathname.startsWith("/records")) return "收益记录";
    if (pathname.startsWith("/admin")) return "后台管理";
    if (pathname.startsWith("/login")) return "后台登录";
    if (pathname.startsWith("/access")) return "口令登录";
    return pathname;
}
function getActiveServer() {
    return localStorage.getItem("mhxy_active_server") || "天府之国";
}
function addVisitLog(input) {
    const logs = readJson("mhxy_visit_logs", []);
    const next = [
        {
            id: Date.now() + Math.floor(Math.random() * 1000000),
            type: input.type || "page_view",
            page: input.page || "",
            serverName: input.serverName || getActiveServer(),
            itemId: input.itemId ?? null,
            itemName: input.itemName ?? null,
            time: new Date().toLocaleString(),
            date: new Date().toISOString().slice(0, 10)
        },
        ...Array.isArray(logs) ? logs : []
    ].slice(0, 10000);
    localStorage.setItem("mhxy_visit_logs", JSON.stringify(next));
}
function trackItemClick(item, page = "物品点击") {
    addVisitLog({
        type: "item_click",
        page,
        serverName: item?.serverName || getActiveServer(),
        itemId: item?.id ?? null,
        itemName: item?.name || item?.itemName || ""
    });
}
function VisitTracker() {
    const pathname = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$navigation$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["usePathname"])();
    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$dist$2f$server$2f$route$2d$modules$2f$app$2d$page$2f$vendored$2f$ssr$2f$react$2e$js__$5b$app$2d$ssr$5d$__$28$ecmascript$29$__["useEffect"])(()=>{
        if (!pathname) return;
        const key = `mhxy_last_page_log_${pathname}`;
        const last = Number(sessionStorage.getItem(key) || 0);
        const now = Date.now();
        if (now - last < 1200) return;
        sessionStorage.setItem(key, String(now));
        addVisitLog({
            type: "page_view",
            page: pageName(pathname),
            serverName: getActiveServer()
        });
    }, [
        pathname
    ]);
    return null;
}
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__30f2b964._.js.map