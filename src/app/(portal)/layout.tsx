import { Brand } from "@/components/brand";
import { PortalNav } from "@/components/portal-nav";
import { requireSession } from "@/modules/auth/server";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  return <div className="portal">
    <aside className="sidebar"><Brand /><PortalNav /><span className="sidebar-user">{user.email}</span></aside>
    <main className="workspace">{children}</main>
  </div>;
}
