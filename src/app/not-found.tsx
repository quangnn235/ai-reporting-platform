import Link from "next/link";
import { Brand } from "@/components/brand";

export default function NotFound() {
  return <main className="not-found"><Brand /><h1>Không tìm thấy trang</h1>
    <p>Trang hoặc báo cáo bạn yêu cầu không khả dụng.</p>
    <Link className="button" href="/">Về trang chủ</Link>
  </main>;
}
