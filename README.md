# AI Reporting Platform

Nền tảng phân tích CSV, XLSX và JSON bằng tiếng Việt. Người dùng đăng nhập, tải dữ liệu, xem thống kê theo cột, lưu báo cáo và xuất Excel hoặc lưu PDF qua hộp thoại in. Ứng dụng dùng Next.js App Router, TypeScript, Tailwind CSS, Supabase Auth/PostgreSQL, Pandas và Recharts.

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
- CSV phải là UTF-8, phân cách bằng dấu phẩy, có tiêu đề duy nhất và ít nhất một dòng dữ liệu. Giới hạn là 2 MiB, 25.000 dòng, 30 cột. Giá trị trống và chỉ chứa khoảng trắng được tính là thiếu.
- Pandas xử lý tệp trong bộ nhớ. PostgreSQL lưu tên tệp, thời điểm tạo và thống kê theo cột. RLS giới hạn hồ sơ và báo cáo theo tài khoản.
- Hạn mức 20 báo cáo mỗi tháng theo UTC. PostgreSQL kiểm tra hạn mức trong cùng giao dịch lưu báo cáo để xử lý các yêu cầu đồng thời.
- Lịch sử hiển thị 100 báo cáo gần nhất. Excel chứa trang tổng quan và thống kê từng cột. Chọn **In / Lưu PDF** để lưu thống kê dưới dạng PDF từ hộp thoại in.
- Phân tích mặc định chạy bằng thống kê. Gemini là lựa chọn bổ sung cho từng báo cáo sau khi người dùng đồng ý chia sẻ tín hiệu tổng hợp.

## Cấu trúc

| Đường dẫn | Vai trò |
| --- | --- |
| `src/app/` | App Router, trang tiếng Việt, xác nhận email và tuyến tải Excel |
| `src/components/` | Điều hướng, biểu mẫu và các thành phần dùng chung |
| `src/modules/auth/`, `users/` | Supabase Auth và quản lý hồ sơ |
| `src/modules/processing/`, `processing/` | Kiểm tra tệp, bộ xử lý bảng và Pandas |
| `src/modules/analysis/`, `visualization/` | Thống kê mở rộng và biểu đồ Recharts |
| `src/modules/ai/` | Hợp đồng provider, Gemini REST, giới hạn, lọc dữ liệu và giao diện nhận xét |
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


## Phân tích hybrid

### Chế độ thống kê

Áp dụng tất cả migration trong `supabase/migrations/`. Giữ `AI_PROVIDER=gemini`, `AI_PROVIDER_PLAN=free` và `AI_ALLOW_PAID=false`. Khi thiếu khóa Free, hệ thống dùng phân tích nội bộ. Các báo cáo cũ vẫn mở được với thống kê cơ bản. Cần tải lại tệp nếu muốn tạo thống kê mở rộng cho báo cáo cũ.

Pandas nhận diện cột số, ngày, văn bản, phân loại và đúng/sai. Ngày hỗ trợ ISO và định dạng `DD/MM/YYYY`. Vai trò cột là suy đoán từ tiêu đề tiếng Việt hoặc tiếng Anh và định dạng. Ngoại lệ dùng ngưỡng 1,5 IQR, còn dòng trùng được so sánh sau khi chuẩn hóa khoảng trắng. Xu hướng cần ít nhất hai kỳ có dữ liệu, lấy độ dốc tuyến tính với ngưỡng 1% trên thang đo của chuỗi. Doanh thu, chi phí và số lượng dùng tổng theo kỳ. Chỉ số số học khác dùng trung bình. Xu hướng không quy kết nguyên nhân. PDF qua trình in chứa các bảng mới và nhận xét AI nếu có. Tệp Excel tiếp tục xuất tổng quan và thống kê cơ bản.

### Bật Gemini Free

1. Tạo khóa Gemini trong dự án Google AI Studio **chưa bật thanh toán**. Kiểm tra model hỗ trợ structured output và có Free Tier cho dự án. API không xác minh dự án gắn với khóa có bật thanh toán hay không.
2. Cấu hình backend bằng `AI_PROVIDER=gemini`, `AI_PROVIDER_PLAN=free`, `AI_MODEL` là ID model đầy đủ (ví dụ `gemini-2.5-flash-lite` nếu còn khả dụng), `AI_GEMINI_FREE_KEY` là khóa của dự án Free và `SUPABASE_AI_SERVER_KEY` là khóa Supabase secret hoặc service role của cùng dự án ứng dụng.
3. Cho phép backend kết nối HTTPS tới `generativelanguage.googleapis.com` nếu môi trường có giới hạn mạng. Khởi động lại Next.js để áp dụng cấu hình. Giữ tất cả khóa riêng ở máy chủ và dùng biến môi trường hoặc kho bí mật của môi trường triển khai.
4. Dùng CSV thử có ít nhất 20 dòng. Tải báo cáo, đọc thông báo dữ liệu, đánh dấu đồng ý và chọn **Tạo nhận xét Gemini**.

Ứng dụng chỉ gửi các mức tổng hợp định sẵn về kích thước, dữ liệu thiếu, dòng trùng, ngoại lệ và xu hướng. Payload chưa đến 1 KiB và không chứa tên cột, số chính xác, kỳ, tên tệp, tài khoản hay bản ghi gốc. Google có thể sử dụng nội dung gửi qua gói miễn phí theo điều khoản hiện hành. Hãy dùng dữ liệu không nhạy cảm khi đánh giá dịch vụ. Nhận định, giả thuyết và hành động của AI xuất hiện bên dưới dữ kiện do Pandas tính. Định dạng và độ dài đầu ra được kiểm tra. Diễn giải vẫn cần người dùng đối chiếu. [Điều khoản Gemini API](https://ai.google.dev/gemini-api/terms)

### Hạn mức, lỗi và chi phí

- Hạn mức báo cáo là 20/tháng; lượt gọi AI được tính riêng. Mặc định mỗi tài khoản có 10 lượt/tháng, toàn hệ thống 300 lượt/tháng, Gemini tối đa 20 lượt/ngày UTC và hai lượt trong 60 giây gần nhất. Chỉnh cận bằng các biến `AI_*_LIMIT`. Đặt một cận bằng 0 để tạm dừng ở phạm vi đó.
- Hạn mức ứng dụng là mức tự đặt chung cho provider, gồm cả yêu cầu lỗi và yêu cầu đang chạy. Hạn mức thực tế phụ thuộc model, dự án và chính sách Google. Khi nhận 429, ứng dụng giữ báo cáo thống kê và tạm dừng lượt Gemini mới trong một phút. Không có gọi lại tự động.
- Lượt gọi được đặt chỗ trong giao dịch. Mỗi báo cáo có tối đa một lượt đang xử lý hoặc một kết quả thành công. Khi lỗi, người dùng có thể thử lại trên cùng báo cáo. Lượt bị gián đoạn được giải phóng sau hai phút khi có yêu cầu mới và vẫn được tính vào hạn mức.
- Nhật ký Supabase ghi tài khoản, giờ, provider/model, trạng thái, token đầu vào/ra từ phản hồi và USD ước tính. Token hoặc chi phí thiếu được lưu là `null`. Người dùng chỉ đọc lượt của mình. Tổng token/tháng dựa trên lượt có metadata. Quota Gemini bên ngoài ứng dụng và hóa đơn thực tế được theo dõi tại Google AI Studio.
- Backend chỉ đọc `AI_GEMINI_FREE_KEY` và chặn cấu hình Paid. Đừng dùng khóa của dự án đã bật billing. Giới hạn ứng dụng có thể chỉnh giảm, với trần 10 lượt/tài khoản/tháng, 300 lượt/tháng toàn hệ thống, 20 lượt/ngày UTC và 2 lượt trong 60 giây. Hạn mức Google thay đổi theo model và dự án. Kiểm tra hạn mức thật trong Google AI Studio.
- Các bài test có thể chạy không cần khóa và mô phỏng thành công, lỗi HTTP, giới hạn, dữ liệu phản hồi sai và timeout. Chạy kiểm tra với Google thật chỉ sau khi xác minh dự án Free.

Để kiểm tra RLS và đặt chỗ đồng thời, chạy `npm run test:db` với URL loopback, publishable key và server key của Supabase cục bộ đã áp dụng migration. Nạp ba biến tương ứng vào môi trường chạy lệnh. Bật xác nhận email tự động trong Supabase kiểm thử. Bài test tạo hai tài khoản riêng rồi xóa chúng sau khi chạy.

## Xác thực Supabase và hồ sơ tài khoản

Áp dụng lần lượt tất cả migration, gồm `202612030003_account_profiles.sql`. Migration tạo hồ sơ cho tài khoản mới ngay khi Supabase Auth ghi người dùng và bổ sung hồ sơ còn thiếu cho tài khoản cũ. Tên đã lưu được giữ lại. Tên hiển thị có thể để trống khi đăng ký. Trang **Cài đặt** hiển thị email, trạng thái xác nhận và cho phép cập nhật tên hoặc đăng xuất phiên hiện tại.

- **Dashboard → Authentication → Providers → Email**. Bật Email và đăng ký bằng email/mật khẩu. Nếu bật xác nhận email, chỉnh **Authentication → URL Configuration → Site URL** thành origin HTTPS của ứng dụng và cấu hình liên kết **Confirm signup** theo phần cài đặt ở trên.
- **Cloud → biến môi trường backend**. Dùng URL Supabase qua HTTPS và publishable key từ **Project Settings → API Keys**. Đặt hai biến `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Khóa anon JWT cũ cũng được hỗ trợ. Tên biến có tiền tố `NEXT_PUBLIC_` dành cho khóa công khai. Không đặt khóa secret/service role vào hai biến này. `SUPABASE_AI_SERVER_KEY` chỉ cần cho AI Task 2 và thuộc cấu hình bí mật phía server.
- Phiên dùng cookie HttpOnly, SameSite=Lax và Secure khi chạy production. Máy chủ xác thực người dùng và PostgreSQL áp dụng RLS. Tài khoản chỉ đọc hồ sơ của mình và chỉ cập nhật `display_name`. Trigger cấp hồ sơ. Báo cáo và lượt dùng AI tiếp tục dùng chính sách đọc theo chủ sở hữu. Quy trình đăng ký trùng email dùng thông báo chung để tránh tiết lộ tài khoản đã tồn tại.
- `npm run test:db` bao gồm kiểm tra Auth và chính sách hồ sơ/báo cáo với hai tài khoản, cùng kiểm tra AI từ Task 2. Sử dụng Supabase loopback kiểm thử với xác nhận email tự động và ba biến khóa/URL như phần kiểm thử hybrid. Bài test chỉ dùng khóa server để dọn tài khoản do bài test tạo.


## Xử lý dữ liệu dùng chung

- **CSV** dùng UTF-8 (có thể có BOM), phân cách bằng dấu phẩy và có hàng tiêu đề. **XLSX** dùng hàng tiêu đề và dữ liệu của trang tính đầu tiên. Chuyển công thức và ô lỗi thành giá trị trước khi tải. **JSON** dùng UTF-8, là mảng đối tượng phẳng chứa giá trị vô hướng hoặc `null`. Thiếu khóa được tính là thiếu dữ liệu.
- Mỗi tệp tối đa 2 MiB, 25.000 dòng và 30 cột. XLSX có tối đa 128 mục ZIP và 16 MiB sau giải nén. Mỗi tiến trình web xử lý tối đa ba tệp đồng thời, với thời gian tối đa 15 giây mỗi worker. Nếu cấu trúc sai, kết quả vượt giới hạn lưu trữ hoặc không còn dữ liệu sau làm sạch, ứng dụng báo lỗi và chưa tạo báo cáo.
- Chế độ mặc định giữ tất cả dòng. Hai tùy chọn làm sạch bỏ dòng trùng hoặc bỏ cả dòng thiếu và trùng trước khi tính chỉ số. Đầu vào được cắt khoảng trắng, chuẩn hóa ô trống và đồng nhất các định dạng ngày nhận diện được. Cảnh báo kiểu số/ngày và ngoại lệ IQR hỗ trợ người xem kiểm tra nguồn.
- Phân nhóm là tùy chọn. Nhập đúng tiêu đề của một cột được phép lưu dưới dạng tổng hợp. Kết quả gồm số dòng và tỷ lệ trên toàn bộ dữ liệu sau làm sạch. Tối đa 10 nhóm theo tần suất, nhóm còn lại gộp thành **Khác** và nhãn thiếu được đếm riêng. Tổng, trung bình, min và max được tính cho cột số phù hợp đầu tiên ngoài cột phân nhóm. Kết quả chung cho mọi cột số còn có tổng, trung bình, min, max và xu hướng theo thời gian khi đủ dữ liệu.
- Báo cáo lưu JSON tổng hợp gồm `rows`, `columns`, `analysis` và `processing.version=1` với metadata, chất lượng, số dòng bị loại, tổng hợp, nhóm và cảnh báo. Mở trang chi tiết và chọn **Tải JSON** để lấy dữ liệu có cấu trúc. Báo cáo cũ vẫn đọc được. Tệp và bản ghi gốc chỉ được xử lý trong bộ nhớ. Nhãn nhóm là một phần của báo cáo có RLS. Gemini tiếp tục nhận phép chiếu đã làm thô, không nhận nhãn nhóm hoặc số tổng hợp mới.
- `processing/domains.py` khai báo hợp đồng `DomainProcessor` và registry. Các lĩnh vực dùng chung pipeline và có cấu hình KPI riêng. Registry vẫn cho phép đăng ký processor bổ sung cho lĩnh vực tương ứng. Processor nhận bản sao bảng đã chuẩn hóa và trả về các số liệu tổng hợp vô hướng để đưa vào `domainMetrics`.
- Core chạy bằng thư viện mã nguồn mở tại chỗ. Task 4 không cần migration, tài khoản dịch vụ mới hoặc lượt Gemini. Chạy các kiểm thử Python/TypeScript bằng `npm test` và kiểm tra RLS với Supabase cục bộ bằng `npm run test:db`.


## Phân tích theo lĩnh vực

Tại **Tải dữ liệu**, chọn **Tự nhận diện** hoặc chọn trực tiếp SEO, Marketing, Kinh doanh, Tài chính, Nhân sự hoặc Công nghệ. Mục **Bán hàng** dùng bộ KPI Kinh doanh. **Dùng chung** giữ cách xử lý thống kê của Task 4.

Tự nhận diện chạy tại chỗ trên bảng đã làm sạch, đối chiếu tiêu đề tiếng Việt hoặc tiếng Anh với các cột có giá trị đúng kiểu. Cần ít nhất hai trường hợp lệ, trong đó có một trường đặc trưng, và ứng viên dẫn đầu phải cách ứng viên thứ hai ít nhất hai điểm. Khi dữ liệu mơ hồ, biểu mẫu yêu cầu chọn lĩnh vực trước khi tạo báo cáo. Xem danh sách tên cột và công thức hỗ trợ tại `processing/domain_config.py`.

KPI chỉ được tính khi có dữ liệu phù hợp. Tỷ lệ dùng các dòng có đủ cả tử và mẫu, và bỏ qua KPI nếu tổng mẫu không dương. So sánh kỳ dùng cột thời gian do pipeline chọn và cần ít nhất hai kỳ. Hãy ghi rõ đơn vị trong tiêu đề của cột đo lường như `response_time_ms`, `cpu_percent` hoặc `ctr_percent`. Số tiền và điểm dùng cùng đơn vị như trong dữ liệu nguồn. Các nhóm chuyên ngành hiển thị tối đa bốn nhóm theo chỉ số tương ứng.

Kết quả có phiên bản nằm trong `processing.domainAnalysis` của JSON báo cáo. Từng KPI hiển thị công thức, đơn vị và danh sách KPI chưa đủ dữ liệu. Giới hạn và RLS của báo cáo hiện có tiếp tục được áp dụng. Gemini chỉ có thể nhận ID lĩnh vực thuộc danh sách cố định và mức phân loại số KPI, bên cạnh các tín hiệu thống kê đã làm thô. Tính toán KPI chạy khi Gemini tắt. Kết quả KPI và nhãn nhóm nằm trong báo cáo, dưới quyền của tài khoản sở hữu.

Thêm lĩnh vực bằng cách khai báo trường, tín hiệu đặc trưng và công thức trong `processing/domain_config.py`, sau đó cập nhật danh sách lựa chọn và schema TypeScript. `processing/domain_detection.py` chịu trách nhiệm nhận diện và `processing/domain_analysis.py` thực thi các phép tính dùng chung. Không cần migration mới cho Task 5.


## Bản báo cáo tùy chỉnh

Mở kết quả phân tích và chọn **Tạo bản báo cáo**. Bản mới tham chiếu dữ liệu tổng hợp đã lưu. Có thể tạo nhiều bản, đặt tên, đổi mẫu, thêm mục tiêu, đối tượng, ngôn ngữ, độ chi tiết và mục hiển thị. Chọn **Lưu báo cáo** để cập nhật bản xem trước và tệp xuất. Phần **Lịch sử báo cáo** cho phép mở lại hoặc xóa bản đã lưu. Xóa bản tùy chỉnh giữ dữ liệu phân tích nguồn.

Khoảng ngày là nhãn báo cáo. Để thay đổi phạm vi tính, tải lại tệp đã lọc theo ngày. Mẫu chỉ hiển thị KPI có sẵn từ phân tích nguồn cùng lĩnh vực. Mẫu khác lĩnh vực sử dụng số liệu thống kê chung. **Tạo lại** bỏ ghi chú của mục được chọn và giữ phần còn lại. Tạo lại toàn bộ bỏ tất cả ghi chú. Ghi chú là phần riêng, các số liệu nguồn vẫn được hiển thị để đối chiếu.

KPI, biểu đồ, nhận xét và khuyến nghị được dựng từ nguồn dữ liệu đã tổng hợp. Với Gemini Free, mở dữ liệu nguồn để đồng ý tạo nhận xét qua luồng Task 2. Bản tiếng Việt có thể hiển thị phần diễn giải định tính đã lưu, được dán nhãn để đối chiếu với nguồn. Bản tiếng Anh dùng nội dung thống kê nội bộ. Các lựa chọn mẫu, ngày và ghi chú không được gửi cho Gemini.

**In / Lưu PDF** dùng chức năng in của Chromium hoặc trình duyệt tương thích. Mẫu A4 sử dụng font tiếng Việt được đóng gói và biểu đồ Recharts. Excel dùng thư viện mã nguồn mở `write-excel-file`. CSV xuất bảng và ghi chú UTF-8 có BOM và vô hiệu hóa text mở đầu bằng ký tự công thức. Excel/CSV chứa dữ liệu biểu đồ ở dạng bảng.

Áp dụng `202612030004_report_editions.sql` sau các migration trước. Bảng mới có RLS theo chủ sở hữu và khóa ngoại kết hợp để gắn bản báo cáo với nguồn cùng tài khoản. Giới hạn 40 bản báo cáo mỗi tài khoản và 16.000 byte tùy chỉnh mỗi bản. Giới hạn 20 tệp phân tích mới/tháng giữ nguyên. Không tạo bản sao dữ liệu nguồn hoặc lưu tệp xuất trong database.

### Giới hạn chi phí

| Dịch vụ hoặc công cụ | Gói và giới hạn liên quan | Điểm cần theo dõi |
|---|---|---|
| Gemini | Chỉ Free Tier. Trần ứng dụng 10 lượt mỗi tài khoản/tháng, 300 lượt toàn hệ thống/tháng, 20 lượt/ngày và 2 lượt/60 giây. | Google có thể áp quota thấp hơn. Giữ billing tắt trong dự án chứa khóa Free. Ứng dụng chuyển sang thống kê khi thiếu khóa, timeout hoặc hết quota. |
| Supabase | Kiểm thử với thành phần Supabase tự host cục bộ. Khi kết nối Supabase hosted, dùng Free và kiểm tra hạn mức dung lượng, egress, người dùng hoạt động trong Dashboard. | Quota dự án hosted có thể làm gián đoạn đăng nhập, lưu và đọc báo cáo. |
| Codex Cloud / GitHub | Workspace và repository hiện có. Task 6 không yêu cầu môi trường hay deployment mới. | Preview phụ thuộc vòng đời workspace. Giữ hosting trong quota miễn phí nếu triển khai sau. |
| Pandas, Recharts, Chromium, write-excel-file, CSV nội bộ | Mã nguồn mở hoặc tính năng trình duyệt, chạy bằng tài nguyên ứng dụng. | Không có dịch vụ chuyển đổi theo lượt. Tệp đầu vào giữ giới hạn 2 MiB, 25.000 dòng và 30 cột. |

## Trung tâm nguồn dữ liệu

Áp dụng migration `202612030005_data_sources.sql` sau Task 6 rồi mở **Nguồn dữ liệu**. Chọn CSV, XLSX hoặc JSON. XLSX cho phép nhập tên trang tính và vùng A1, ví dụ `B2:E100` với hàng đầu vùng là tiêu đề. Preview hiển thị kiểu, số ô thiếu, ID khả dĩ, dòng trùng, khóa JSON không đồng nhất và một mẫu cắt gọn. Lưu ánh xạ đổi tên, đổi kiểu hoặc bỏ cột, rồi xem trước lại trước khi xác nhận nhập. Lỗi đổi kiểu nêu dòng dữ liệu bắt đầu từ 1 và tên cột. Xem trước không tự suy đoán lĩnh vực. Tự nhận diện lĩnh vực chỉ chạy ở bước phân tích sau xác nhận. Tệp gốc chỉ được xử lý trong bộ nhớ.

Có thể ghép thêm một tệp cùng định dạng và schema. Khai báo tên cột định danh gốc. Giá trị định danh phải có mặt và duy nhất trong cả hai tệp. Hai tệp dùng chung cấu hình sheet/vùng và giới hạn tổng 2 MiB, 25.000 dòng. Đổi cấu trúc nguồn thì kiểm tra lại ánh xạ. CSV/XLSX/JSON trực tiếp ở màn hình tải dữ liệu cũ vẫn hoạt động.

**Đồng bộ thủ công** dùng snapshot trong bộ nhớ tối đa hai phút. Khi chạy nhiều instance, cần cùng instance cho lần xem trước và đồng bộ. Tải lại tệp hoặc gọi lại preview sau khi hết hạn. Lịch sử giữ mã lỗi an toàn và liên kết kết quả phân tích. Hai lần đồng bộ cùng byte và cấu hình trên một nguồn dùng lại cùng báo cáo và một mục lịch sử thành công. RLS và khóa theo nguồn bảo vệ thao tác đồng thời. Giới hạn 30 nguồn/tài khoản, 30 lỗi gần nhất/nguồn và 20 báo cáo mới/tháng. Xóa nguồn xóa cấu hình và lịch sử đồng bộ, giữ báo cáo đã tạo. Ngắt kết nối ngăn gọi và nhập thêm dữ liệu. Báo cáo nguồn dùng tiếp các màn hình Task 5 và Task 6.

**REST JSON** cần môi trường hỗ trợ DNS A và kết nối HTTPS trực tiếp tới các host miễn phí, đáng tin cậy trong `DATA_CONNECTOR_HOSTS`. Chỉ cho phép host chính xác và cổng HTTPS mặc định. Cho phép POST riêng bằng `DATA_CONNECTOR_POST_HOSTS`, chỉ dùng cho endpoint truy vấn đã xác nhận không ghi dữ liệu, không tính phí. Tiến trình chặn địa chỉ riêng, loopback, metadata và redirect, rồi giữ nguyên IP công khai đã xác minh khi mở TLS. Với môi trường chỉ cho egress qua proxy như Codex Cloud hiện tại, dùng tệp xuất thay cho việc tắt bảo vệ SSRF.

Cấu hình cho phép GET/POST, API key qua `X-API-Key`, Bearer hoặc Basic, đường dẫn mảng bản ghi JSON và phân trang số tối đa ba trang, bắt đầu từ 1. Query, header dạng JSON với tiền tố `x-client-`, nội dung POST và credentials chỉ dùng trong lần xem trước, không lưu. Đặt URL không chứa secret trong đường dẫn. Tối đa 6 lần preview API/phút/tài khoản/mỗi tiến trình, 8 giây cho cả lần đọc và 2 MiB tổng dữ liệu. Khi quay lại nguồn, nhập lại khóa nếu cần. Mỗi lần preview gọi API thật, kể cả khi chưa xác nhận nhập.

Google Sheets OAuth, dịch vụ lưu trữ và database ngoài chưa có driver hoạt động. Dùng tệp CSV/XLSX xuất từ nguồn. Kiểu `Connector` tách việc đọc nguồn khỏi Task 4–6 để thêm driver sau. Phiên bản này giữ lịch sử các lần nạp đầy đủ. Đồng bộ incremental, cursor, lịch tự động và join giữa các nguồn REST vẫn chưa có. Task 7 dùng Supabase cục bộ và công cụ miễn phí khi kiểm thử. Mọi API bên ngoài phải nằm trong hạn mức Free của nhà cung cấp trước khi thêm host. Task 7 không thay đổi cấu hình Gemini.
