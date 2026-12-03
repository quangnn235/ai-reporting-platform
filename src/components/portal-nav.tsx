"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesColumnIncreasing, Database, FileText, LayoutDashboard, Settings, Upload } from "lucide-react";

const items = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/upload", label: "Tải dữ liệu", icon: Upload },
  { href: "/sources", label: "Nguồn dữ liệu", icon: Database },
  { href: "/analysis", label: "Phân tích", icon: ChartNoAxesColumnIncreasing },
  { href: "/reports", label: "Lịch sử báo cáo", icon: FileText },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

export function PortalNav() {
  const path = usePathname();
  return <nav className="portal-nav" aria-label="Không gian làm việc">
    {items.map(({ href, label, icon: Icon }) => <Link key={href} href={href}
      aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
      <Icon size={18} />{label}
    </Link>)}
  </nav>;
}
