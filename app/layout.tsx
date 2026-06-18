import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import AccessGuard from "./AccessGuard";
import VisitTracker from "./VisitTracker";
import StateSyncer from "./StateSyncer";

export const metadata: Metadata = {
  title: "志彬刷子宝",
  description: "物价查询、收益计算、商人收与商人出参考",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <StateSyncer />
        <VisitTracker />
        <AccessGuard>
          <header className="site-header">
            <div className="container header-inner">
              <Link href="/" className="logo">志彬刷子宝</Link>

              <nav>
                <Link href="/">首页</Link>
                <Link href="/prices">物价库</Link>
                <Link href="/calculator">收益计算器</Link>
                <Link href="/records">收益记录</Link>
                <Link href="/admin">后台</Link>
              </nav>
            </div>
          </header>

          {children}

          <footer className="footer">
            <div className="container">志彬刷子宝 · 物价查询与收益计算工具</div>
          </footer>
        </AccessGuard>
      
          <footer className="footer legal-footer">
            <div className="container" style={{ textAlign: "center" }}>
              <div>© 志彬刷子宝 · 非官方玩家数据平台</div>
              <div style={{ marginTop: 8, display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
                <Link href="/disclaimer">免责声明</Link>
                <span>|</span>
                <Link href="/copyright">版权声明</Link>
                <span>|</span>
                <Link href="/contact">联系我们</Link>
              </div>
            </div>
          </footer>

        </body>
    </html>
  );
}
