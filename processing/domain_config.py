"""Domain dictionaries and KPI definitions. Add a config to register a domain."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Kpi:
    key: str
    label: str
    unit: str
    operation: str
    fields: tuple[str, ...]
    formula: str
    warn_above: float | None = None


@dataclass(frozen=True)
class Domain:
    name: str
    fields: dict[str, str]
    anchors: frozenset[str]
    kpis: tuple[Kpi, ...]
    segments: tuple[tuple[str, str, str, frozenset[str]], ...] = ()


DOMAINS = {
    "seo": Domain("SEO", {
        "organic": "organic traffic|organic sessions|organic search traffic|luu luong tu nhien",
        "channel": "source|traffic source|channel|kenh",
        "sessions": "sessions|visits|luot truy cap",
        "clicks": "clicks|organic clicks|luot nhap",
        "impressions": "impressions|organic impressions|luot hien thi",
        "ctr": "ctr percent|ctr pct|ty le nhap percent",
        "position": "average position|avg position|position|vi tri trung binh",
        "keywords": "keyword|keywords|query|tu khoa",
        "backlinks": "backlinks|backlink count|lien ket tro ve",
    }, frozenset({"organic", "position", "keywords", "backlinks"}), (
        Kpi("organic", "Lượt truy cập tự nhiên", "count", "sum", ("organic",), "Tổng lượt truy cập tự nhiên trong tệp"),
        Kpi("organic_growth", "Tăng trưởng truy cập tự nhiên", "percent", "growth", ("organic",), "Chênh lệch tổng hai kỳ gần nhất chia cho trị tuyệt đối của kỳ gốc"),
        Kpi("clicks", "Lượt nhấp", "count", "sum", ("clicks",), "Tổng lượt nhấp"),
        Kpi("impressions", "Lượt hiển thị", "count", "sum", ("impressions",), "Tổng lượt hiển thị"),
        Kpi("ctr", "CTR", "percent", "ratio", ("clicks", "impressions"), "Lượt nhấp ÷ lượt hiển thị × 100 trên các dòng có đủ hai số"),
        Kpi("observed_ctr", "CTR trung bình đã cung cấp", "percent", "mean", ("ctr",), "Trung bình không trọng số của các CTR có đơn vị phần trăm"),
        Kpi("keywords", "Từ khóa riêng biệt", "count", "distinct", ("keywords",), "Số từ khóa hoặc truy vấn khác nhau"),
        Kpi("keyword_clicks", "Từ khóa dẫn đầu theo lượt nhấp", "count", "groups", ("keywords", "clicks"), "Tổng lượt nhấp theo từ khóa, tối đa 4 nhóm"),
        Kpi("position", "Vị trí trung bình", "position", "mean", ("position",), "Trung bình không trọng số của vị trí trong tệp"),
        Kpi("ranking_change", "Thay đổi vị trí", "position", "period_delta", ("position",), "Vị trí trung bình kỳ mới trừ kỳ trước. Giá trị âm là cải thiện."),
        Kpi("backlinks", "Backlink trung bình theo bản ghi", "count", "mean", ("backlinks",), "Trung bình số backlink mỗi bản ghi"),
    ), (("organic", "channel", "sessions", frozenset({"organic search", "organic", "tim kiem tu nhien"})),)),
    "marketing": Domain("Marketing", {
        "campaign": "campaign|campaign name|chien dich",
        "leads": "leads|lead count|khach hang tiem nang",
        "conversions": "conversions|conversion count|chuyen doi",
        "visits": "sessions|visits|clicks|luot nhap|luot truy cap",
        "cost": "ad spend|ad cost|spend|campaign cost|cost|chi phi quang cao|chi phi",
        "revenue": "attributed revenue|campaign revenue|revenue|doanh thu",
        "engagement": "engagements|interactions|tuong tac",
    }, frozenset({"campaign", "leads", "conversions", "engagement"}), (
        Kpi("campaigns", "Số chiến dịch", "count", "distinct", ("campaign",), "Số chiến dịch khác nhau"),
        Kpi("campaign_leads", "Chiến dịch dẫn đầu theo lead", "count", "groups", ("campaign", "leads"), "Tổng lead theo chiến dịch, tối đa 4 nhóm"),
        Kpi("leads", "Lead", "count", "sum", ("leads",), "Tổng lead"),
        Kpi("conversions", "Chuyển đổi", "count", "sum", ("conversions",), "Tổng lượt chuyển đổi"),
        Kpi("conversion_rate", "Tỷ lệ chuyển đổi", "percent", "ratio", ("conversions", "visits"), "Chuyển đổi ÷ phiên, lượt truy cập hoặc lượt nhấp × 100"),
        Kpi("cost", "Chi phí chiến dịch", "source_amount", "sum", ("cost",), "Tổng chi phí trong tệp"),
        Kpi("roi", "ROI", "percent", "relative_difference", ("revenue", "cost"), "(Doanh thu − chi phí) ÷ chi phí × 100 trên các dòng có đủ hai số"),
        Kpi("engagement", "Lượt tương tác", "count", "sum", ("engagement",), "Tổng lượt tương tác"),
    )),
    "business": Domain("Kinh doanh", {
        "revenue": "revenue|net revenue|sales revenue|doanh thu|doanh so",
        "profit": "profit|net profit|loi nhuan",
        "cost": "cost|costs|chi phi",
        "orders": "orders|order count|don hang",
        "customers": "customers|customer count|khach hang",
        "customer_id": "customer id|client id|ma khach|ma khach hang",
        "product": "product|product name|san pham",
    }, frozenset({"revenue", "orders", "customers", "customer_id", "product"}), (
        Kpi("revenue", "Doanh thu", "source_amount", "sum", ("revenue",), "Tổng doanh thu"),
        Kpi("revenue_growth", "Tăng trưởng doanh thu", "percent", "growth", ("revenue",), "Chênh lệch tổng doanh thu hai kỳ gần nhất ÷ trị tuyệt đối kỳ gốc × 100"),
        Kpi("profit", "Lợi nhuận ghi nhận", "source_amount", "sum", ("profit",), "Tổng lợi nhuận từ dữ liệu nguồn"),
        Kpi("profit_from_cost", "Chênh lệch doanh thu và chi phí", "source_amount", "difference", ("revenue", "cost"), "Tổng doanh thu − tổng chi phí trên các dòng có đủ hai số"),
        Kpi("orders", "Đơn hàng", "count", "sum", ("orders",), "Tổng số đơn hàng"),
        Kpi("unique_customers", "Khách hàng riêng biệt", "count", "distinct", ("customer_id",), "Số mã khách hàng khác nhau"),
        Kpi("customer_growth", "Thay đổi số khách hàng trung bình", "percent", "mean_growth", ("customers",), "Thay đổi số khách hàng trung bình trên mỗi bản ghi giữa hai kỳ gần nhất"),
        Kpi("sales_by_product", "Sản phẩm dẫn đầu theo doanh thu", "source_amount", "groups", ("product", "revenue"), "Tổng doanh thu theo sản phẩm, tối đa 4 nhóm"),
    )),
    "finance": Domain("Tài chính", {
        "income": "income|total income|thu nhap|tong thu",
        "expenses": "expenses|total expenses|chi tieu|tong chi",
        "inflow": "cash inflow|cash receipts|tien vao",
        "outflow": "cash outflow|cash payments|tien ra",
        "cash_flow": "cash flow|net cash flow|dong tien",
        "profit": "profit|net profit|loi nhuan",
        "revenue": "revenue|net revenue|doanh thu",
        "budget": "budget|planned spend|ngan sach",
        "actual": "actual spend|actual expenses|chi thuc te",
    }, frozenset({"income", "expenses", "cash_flow", "inflow", "outflow", "budget"}), (
        Kpi("income", "Tổng thu", "source_amount", "sum", ("income",), "Tổng thu nhập"),
        Kpi("expenses", "Tổng chi", "source_amount", "sum", ("expenses",), "Tổng chi phí ghi nhận"),
        Kpi("income_balance", "Chênh lệch thu chi", "source_amount", "difference", ("income", "expenses"), "Tổng thu − tổng chi trên các dòng có đủ hai số"),
        Kpi("cash_flow", "Dòng tiền thuần ghi nhận", "source_amount", "sum", ("cash_flow",), "Tổng dòng tiền thuần đã ghi nhận"),
        Kpi("net_cash", "Dòng tiền thuần từ dòng vào và ra", "source_amount", "difference", ("inflow", "outflow"), "Tổng tiền vào − tổng tiền ra trên các dòng có đủ hai số"),
        Kpi("profit_margin", "Biên lợi nhuận", "percent", "ratio", ("profit", "revenue"), "Lợi nhuận ÷ doanh thu × 100 trên các dòng có đủ hai số"),
        Kpi("budget_variance", "Chênh lệch so với ngân sách", "source_amount", "difference", ("actual", "budget"), "Chi thực tế − ngân sách. Số dương là vượt ngân sách.", 0),
    )),
    "hr": Domain("Nhân sự", {
        "employees": "headcount|employees|employee count|so nhan vien|nhan su",
        "hires": "hires|new hires|recruits|tuyen moi",
        "applications": "applications|applicants|job applications|ung vien",
        "departures": "departures|leavers|terminations|nghi viec",
        "performance": "performance score|employee rating|diem hieu suat",
    }, frozenset({"employees", "hires", "applications", "departures", "performance"}), (
        Kpi("headcount", "Quy mô nhân sự trung bình", "count", "mean", ("employees",), "Trung bình số nhân viên theo bản ghi"),
        Kpi("headcount_growth", "Thay đổi quy mô nhân sự", "percent", "mean_growth", ("employees",), "Thay đổi bình quân số nhân viên giữa hai kỳ gần nhất"),
        Kpi("hires", "Nhân viên tuyển mới", "count", "sum", ("hires",), "Tổng số nhân viên tuyển mới"),
        Kpi("applications", "Ứng viên", "count", "sum", ("applications",), "Tổng lượt ứng tuyển"),
        Kpi("hiring_rate", "Tỷ lệ tuyển dụng", "percent", "ratio", ("hires", "applications"), "Tuyển mới ÷ ứng tuyển × 100"),
        Kpi("departures", "Lượt nghỉ việc", "count", "sum", ("departures",), "Tổng lượt nghỉ việc"),
        Kpi("turnover", "Tỷ lệ nghỉ việc", "percent", "turnover", ("departures", "employees"), "Tổng nghỉ việc ÷ quy mô nhân sự trung bình × 100"),
        Kpi("performance", "Điểm hiệu suất trung bình", "source_score", "mean", ("performance",), "Trung bình điểm hiệu suất trong tệp"),
    )),
    "technology": Domain("Công nghệ", {
        "requests": "requests|api requests|api calls|request count|api usage|luot goi api",
        "errors": "errors|error count|failed requests|loi",
        "latency": "latency ms|response time ms|duration ms|thoi gian phan hoi ms",
        "cpu": "cpu percent|cpu usage percent|cpu pct",
        "memory": "memory percent|memory usage percent|ram pct",
        "endpoint": "endpoint|api endpoint|route",
    }, frozenset({"requests", "latency", "cpu", "memory", "endpoint"}), (
        Kpi("requests", "Lượt gọi API", "count", "sum", ("requests",), "Tổng lượt gọi API"),
        Kpi("errors", "Số lỗi", "count", "sum", ("errors",), "Tổng số lỗi"),
        Kpi("error_rate", "Tỷ lệ lỗi", "percent", "ratio", ("errors", "requests"), "Số lỗi ÷ lượt gọi API × 100"),
        Kpi("latency", "Thời gian phản hồi trung bình", "ms", "mean", ("latency",), "Trung bình không trọng số của giá trị phản hồi tính bằng ms"),
        Kpi("latency_p95", "Thời gian phản hồi P95", "ms", "p95", ("latency",), "Phân vị 95 của các mẫu ms trong tệp"),
        Kpi("cpu", "CPU trung bình", "percent", "mean", ("cpu",), "Trung bình mức sử dụng CPU tính bằng phần trăm"),
        Kpi("memory", "Bộ nhớ trung bình", "percent", "mean", ("memory",), "Trung bình mức sử dụng bộ nhớ tính bằng phần trăm"),
    )),
}

# Sales was already available in Task 4 and shares the business analysis rules.
DOMAINS["sales"] = Domain("Bán hàng", DOMAINS["business"].fields, DOMAINS["business"].anchors, DOMAINS["business"].kpis)

TEXT_FIELDS = frozenset({"keywords", "campaign", "customer_id", "product", "endpoint", "channel"})
