# AI Reporting Platform

Nền tảng phân tích CSV bằng tiếng Việt. Người dùng đăng nhập, tải dữ liệu, xem thống kê theo cột, lưu báo cáo và xuất Excel hoặc lưu PDF qua hộp thoại in. Ứng dụng dùng Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth/PostgreSQL, Pandas và Recharts.

## Cài đặt và chạy

Yêu cầu Node.js 24, npm và Python 3.12. Chạy các lệnh sau tại thư mục gốc của repository trên Linux/macOS:

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r processing/requirements.txt
cp .env.example .env.local
```

1. Tạo hoặc chọn dự án Supabase. Để chạy cục bộ với Supabase CLI và Docker, dùng `supabase init` rồi `supabase start` tại thư mục gốc. Supabase CLI đọc migration trong `supabase/migrations/`; với dự án từ xa, áp dụng migration qua Supabase CLI đã liên kết hoặc SQL Editor.
2. Điền URL và **publishable key** của dự án vào `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` trong `.env.local`. Có thể dùng khóa anon của dự án cũ ở cùng trường. Khóa service role không cần thiết.
3. Bật nhà cung cấp Email trong Supabase Auth. Đặt **Site URL** theo origin của ứng dụng, ví dụ `http://localhost:3000` khi phát triển. Nếu bật xác nhận email, đặt đích liên kết trong mẫu **Confirm signup** thành `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}`. Với Supabase CLI, có thể đặt cấu hình tương đương trong `supabase/config.toml` và dùng hộp thư local để nhận thư xác nhận.
4. Chạy ứng dụng từ thư mục gốc:

```sh
PYTHON_BIN="$PWD/.venv/bin/python" npm run dev
```

Mở `http://localhost:3000`. Đăng ký, đăng nhập rồi tải tệp `public/examples/doanh-so.csv` để thử. Nếu chưa cấu hình Supabase, trang chủ vẫn mở được và trang đăng nhập hiển thị trạng thái cấu hình. Ứng dụng cần được chạy trên máy chủ Node.js có Python và thư mục `processing/`. Để chạy bản production, dùng `npm run build` rồi chạy `npm run start` với cùng biến `PYTHON_BIN`.

## Luồng nền tảng

- Trang chủ, đăng nhập và đăng ký có giao diện công khai. Tổng quan, tải dữ liệu, phân tích, lịch sử báo cáo và cài đặt yêu cầu phiên Supabase.
- CSV phải là UTF-8, phân cách bằng dấu phẩy, có tiêu đề duy nhất và ít nhất một dòng dữ liệu. Giới hạn là 2 MB, 25.000 dòng, 30 cột. Giá trị trống và chỉ chứa khoảng trắng được tính là thiếu.
- Pandas xử lý tệp trong bộ nhớ. PostgreSQL lưu tên tệp, thời điểm tạo và thống kê theo cột. RLS giới hạn hồ sơ và báo cáo theo tài khoản.
- Hạn mức 20 báo cáo mỗi tháng theo UTC. PostgreSQL kiểm tra hạn mức trong cùng giao dịch lưu báo cáo để xử lý các yêu cầu đồng thời.
- Lịch sử hiển thị 100 báo cáo gần nhất. Excel chứa trang tổng quan và thống kê từng cột. Chọn **In / Lưu PDF** để lưu thống kê dưới dạng PDF từ hộp thoại in.
- Phân tích hiện dùng các quy tắc thống kê. Tích hợp mô hình AI, thanh toán và quản lý nhóm chưa được triển khai.

## Cấu trúc

| Đường dẫn | Vai trò |
| --- | --- |
| `src/app/` | App Router, trang tiếng Việt, xác nhận email và tuyến tải Excel |
| `src/components/` | Điều hướng, biểu mẫu và các thành phần dùng chung |
| `src/modules/auth/`, `users/` | Supabase Auth và quản lý hồ sơ |
| `src/modules/processing/`, `processing/` | Kiểm tra tệp, bộ xử lý CSV và Pandas |
| `src/modules/analysis/`, `visualization/` | Nhận xét theo quy tắc và biểu đồ Recharts |
| `src/modules/reports/`, `exports/`, `usage/` | Lưu báo cáo, Excel/PDF và hạn mức |
| `supabase/migrations/` | PostgreSQL schema, RLS và hàm lưu có hạn mức |
| `tests/` | Kiểm tra xác thực dữ liệu, tích hợp tiến trình Python, Excel và hạn mức UTC |

## Kiểm tra

```sh
npm run lint
npm run typecheck
PYTHON_BIN="$PWD/.venv/bin/python" npm test
npm run build
```

Các kiểm tra trên chạy độc lập với dự án Supabase từ xa. Để kiểm tra toàn luồng trên dự án đã cấu hình, thử đăng ký, xác nhận email, đăng nhập, tải CSV mẫu, đọc báo cáo, tải Excel, lưu PDF, cập nhật tên và đăng xuất. Dùng tài khoản thứ hai để kiểm tra quyền truy cập báo cáo.
