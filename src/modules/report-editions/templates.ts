import type { EditionSettings } from "./schema";

type Template = { label: [string, string]; priority: string[] };

const business: Template = {
  label: ["Kinh doanh", "Business"],
  priority: ["revenue", "revenue_growth", "orders", "profit", "unique_customers", "sales_by_product"],
};

export const templates: Record<EditionSettings["domain"], Template> = {
  general: { label: ["Dùng chung", "General"], priority: [] },
  seo: { label: ["SEO", "SEO"], priority: ["organic", "organic_growth", "clicks", "impressions", "ctr", "position", "keyword_clicks"] },
  marketing: { label: ["Marketing", "Marketing"], priority: ["campaigns", "leads", "conversions", "conversion_rate", "cost", "roi", "campaign_leads"] },
  business,
  sales: { ...business, label: ["Bán hàng", "Sales"] },
  finance: { label: ["Tài chính", "Finance"], priority: ["income", "expenses", "income_balance", "cash_flow", "net_cash", "profit_margin", "budget_variance"] },
  hr: { label: ["Nhân sự", "HR"], priority: ["headcount", "hires", "hiring_rate", "departures", "turnover", "headcount_growth"] },
  technology: { label: ["Công nghệ", "Technology"], priority: ["requests", "error_rate", "latency", "latency_p95", "cpu", "memory"] },
};

export const englishKpis: Record<string, string> = {
  organic: "Organic traffic", organic_growth: "Organic traffic growth", clicks: "Clicks",
  impressions: "Impressions", ctr: "Click-through rate", position: "Average position",
  keyword_clicks: "Clicks by keyword", campaigns: "Campaigns", campaign_leads: "Leads by campaign",
  leads: "Leads", conversions: "Conversions", conversion_rate: "Conversion rate", cost: "Cost", roi: "ROI",
  revenue: "Revenue", revenue_growth: "Revenue growth", orders: "Orders", profit: "Reported profit",
  unique_customers: "Unique customers", sales_by_product: "Revenue by product",
  income: "Income", expenses: "Expenses", income_balance: "Income less expenses",
  cash_flow: "Reported cash flow", net_cash: "Net cash flow", profit_margin: "Profit margin",
  budget_variance: "Budget variance", headcount: "Average headcount", headcount_growth: "Headcount growth",
  hires: "New hires", hiring_rate: "Hiring rate", departures: "Departures", turnover: "Turnover rate",
  requests: "API requests", error_rate: "Error rate", latency: "Average response time",
  latency_p95: "P95 response time", cpu: "Average CPU usage", memory: "Average memory usage",
};
