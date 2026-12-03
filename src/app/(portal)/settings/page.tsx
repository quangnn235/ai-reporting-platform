import { SettingsForm } from "@/components/forms";
import { signOut } from "@/modules/auth/actions";
import { loadProfile } from "@/modules/users/profile";

export const metadata = { title: "Cài đặt" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const profile = await loadProfile();
  return <>
    <header className="workspace-head"><div><h1>Cài đặt</h1><p>Quản lý hồ sơ và phiên đăng nhập.</p></div></header>
    <section className="card panel settings-panel"><h2>Hồ sơ cá nhân</h2>
      <p>Email <strong>{profile.email}</strong></p>
      <p className="muted">{profile.emailVerified ? "Email đã xác nhận" : "Email chưa xác nhận"}</p>
      {profile.unavailable ? <p role="alert" className="notice error">Không thể tải hồ sơ. Vui lòng thử lại.</p> : <SettingsForm displayName={profile.displayName} />}
    </section>
    <section className="card panel settings-panel"><h2>Phiên đăng nhập</h2>
      {(await searchParams).notice === "signout" && <p role="alert" className="notice error">Không thể đăng xuất. Vui lòng thử lại.</p>}
      <form action={signOut}><button className="button button-secondary">Đăng xuất</button></form>
    </section>
  </>;
}
