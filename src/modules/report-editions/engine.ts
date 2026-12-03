import { summarize } from "@/modules/analysis/insights";
import type { Narrative } from "@/modules/ai/provider";
import type { DataProfile } from "@/modules/processing/schema";
import type { EditionSettings, Section } from "./schema";
import { englishKpis, templates } from "./templates";

export type TableRow = (string | number | null)[];
export type ReportChart = { kind: "line" | "area" | "bar" | "donut"; title: string; points: { label: string; value: number }[] };
type Recommendation = { issue: string; evidence: string; action: string; priority: string; tracking: string };

export function generateEdition(profile: DataProfile, settings: EditionSettings, narrative?: Narrative | null) {
  const local = (vi: string, en: string) => settings.language === "vi" ? vi : en;
  const number = new Intl.NumberFormat(settings.language === "vi" ? "vi-VN" : "en", { maximumFractionDigits: 3 });
  const template = templates[settings.domain];
  const domain = local(...template.label);
  const labels: Record<Section, string> = {
    summary: local("Tóm tắt điều hành", "Executive summary"), kpis: local("Chỉ số và dữ liệu", "KPIs and data"),
    charts: local("Biểu đồ", "Charts"), insights: local("Nhận xét", "Insights"),
    recommendations: local("Đề xuất hành động", "Recommendations"),
  };
  const summary = summarize(profile);
  const sourceDomain = profile.processing?.domainAnalysis;
  const matched = sourceDomain?.domain === settings.domain ||
    (sourceDomain?.domain === "business" && settings.domain === "sales") ||
    (sourceDomain?.domain === "sales" && settings.domain === "business");
  const domainMetrics = matched && sourceDomain ? sourceDomain.metrics : [];
  const rank = (id: string) => {
    const index = template.priority.indexOf(id);
    return index < 0 ? template.priority.length : index;
  };
  const metrics = [...domainMetrics].sort((a, b) => rank(a.id) - rank(b.id));
  const limit = settings.detail === "summary" ? 4 : settings.detail === "standard" ? 12 : 30;
  const metricLabel = (metric: typeof metrics[number]) => local(metric.label,
    englishKpis[metric.id] ?? metric.id.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase()));
  const units = {
    count: local("lượt", "count"), percent: "%", position: local("vị trí", "positions"),
    source_amount: local("đơn vị nguồn", "source units"), source_score: local("điểm nguồn", "source score"), ms: "ms",
  };
  const period = settings.periodStart ? settings.periodStart + " → " + settings.periodEnd : local("Toàn bộ tệp nguồn", "Whole source file");
  const periodNote = settings.periodStart
    ? local("Khoảng ngày chỉ dùng để ghi nhãn. Số liệu vẫn thuộc tệp nguồn đã lưu.", "Dates label the report. Figures still cover the saved source file.")
    : "";
  const domainNote = settings.domain !== "general" && !matched
    ? local("Nguồn chưa có KPI cho mẫu này. Dùng thống kê chung hoặc tải lại dữ liệu với lĩnh vực tương ứng.",
      "The source has no KPIs for this template. Use the general statistics or analyze the source with the matching domain.")
    : "";
  const kpis: TableRow[] = metrics.filter((metric) => metric.value !== null).slice(0, limit)
    .map((metric) => [metricLabel(metric), metric.value, units[metric.unit],
      metric.warning ? local("Vượt ngưỡng", "Threshold exceeded") : local("Đã tính", "Calculated"),
      local(metric.formula, "")]);
  const overviewRows: TableRow[] = [
    [local("Dòng dữ liệu", "Rows"), profile.rows, "", "", ""],
    [local("Cột dữ liệu", "Columns"), profile.columns.length, "", "", ""],
    [local("Độ đầy đủ", "Completeness"), summary.completeness * 100, "%", "", ""],
  ];
  const trends = (profile.analysis?.details ?? []).flatMap(({ trend }, index) =>
    trend ? [{ label: profile.columns[index].name, ...trend }] : []).slice(0, limit);
  const trendRows: TableRow[] = trends.map((trend) => [
    trend.label, trend.previous, trend.previousValue, trend.current, trend.currentValue, trend.percentChange,
  ]);
  const charts: ReportChart[] = [];
  for (const trend of trends.slice(0, settings.detail === "detailed" ? 2 : 1)) {
    charts.push({ kind: trend.aggregation === "mean" ? "line" : "area", title: trend.label,
      points: [{ label: trend.previous, value: trend.previousValue }, { label: trend.current, value: trend.currentValue }] });
  }
  const grouped = metrics.find(({ groups }) => groups.length > 0);
  if (grouped) charts.push({ kind: "bar", title: metricLabel(grouped), points: grouped.groups });
  const groups = profile.processing?.grouping?.groups ?? [];
  if (groups.length >= 2 && groups.length <= 8 && groups.every(({ count }) => count > 0)) {
    charts.push({ kind: "donut", title: local("Tỷ trọng dòng theo nhóm", "Row share by group"),
      points: groups.map((group) => ({ label: group.label ?? (group.kind === "other" ? local("Khác", "Other") : local("Thiếu", "Missing")), value: group.count })) });
  }
  if (!charts.length) charts.push({ kind: "bar", title: local("Độ đầy đủ theo cột (%)", "Completeness by column (%)"),
    points: profile.columns.slice(0, limit).map(({ name, missing }) => ({ label: name, value: (profile.rows - missing) / profile.rows * 100 })) });

  const recommendations: Recommendation[] = [];
  const findings: string[] = [];
  if (summary.missing) {
    const evidence = local(`${number.format(summary.missing)} ô trống trong bảng thống kê chất lượng.`,
      `${number.format(summary.missing)} empty cells in the data quality table.`);
    findings.push(evidence);
    recommendations.push({ issue: local("Dữ liệu thiếu", "Missing data"), evidence,
      action: local("Kiểm tra cách nhập dữ liệu trước khi dùng các chỉ số bị ảnh hưởng.", "Check data entry before relying on affected metrics."),
      priority: local("Cao", "High"), tracking: local("Độ đầy đủ", "Completeness") });
  }
  const duplicates = profile.analysis?.duplicateRows ?? 0;
  if (duplicates) {
    const evidence = local(`${number.format(duplicates)} dòng trùng còn trong dữ liệu sau xử lý.`,
      `${number.format(duplicates)} duplicate rows remain after processing.`);
    findings.push(evidence);
    recommendations.push({ issue: local("Bản ghi trùng", "Duplicate records"), evidence,
      action: local("Đối chiếu bản ghi trùng với nguồn trước khi loại bỏ.", "Check duplicates against the source before removing them."),
      priority: local("Trung bình", "Medium"), tracking: local("Số dòng trùng", "Duplicate rows") });
  }
  const anomalies = (profile.analysis?.details ?? []).flatMap((item, index) =>
    item.outliers ? [{ column: profile.columns[index].name, count: item.outliers }] : []);
  if (anomalies.length) {
    const { column, count } = anomalies[0];
    const evidence = local(`Cột ${column} có ${number.format(count)} ngoại lệ theo IQR.`,
      `Column ${column} contains ${number.format(count)} IQR outliers.`);
    findings.push(evidence);
    recommendations.push({ issue: local("Giá trị bất thường", "Unusual values"), evidence,
      action: local("Đối chiếu giá trị với tệp nguồn để phân biệt lỗi nhập và biến động thực tế.", "Check the source values to distinguish entry errors from real variation."),
      priority: local("Trung bình", "Medium"), tracking: local("Số ngoại lệ IQR", "IQR outliers") });
  }
  for (const flagged of metrics) {
    if (!flagged.warning || flagged.value === null) continue;
    const evidence = local(`${metricLabel(flagged)} = ${number.format(flagged.value)} ${units[flagged.unit]} trong bảng KPI.`,
      `${metricLabel(flagged)} = ${number.format(flagged.value)} ${units[flagged.unit]} in the KPI table.`);
    findings.push(evidence);
    recommendations.push({ issue: local("KPI vượt ngưỡng", "KPI above threshold"), evidence,
      action: flagged.id === "budget_variance"
        ? local("Đối chiếu chi phí thực tế với ngân sách cùng kỳ và xác minh đơn vị đo.", "Reconcile actual spend with the budget for the same period and verify units.")
        : local("Đối chiếu giá trị nguồn với ngưỡng và đơn vị đã cấu hình.", "Check the source value against the configured threshold and unit."),
      priority: local("Cao", "High"), tracking: metricLabel(flagged) });
  }
  for (const trend of trends.slice(0, 3)) {
    findings.push(local(`${trend.label}: ${number.format(trend.previousValue)} (${trend.previous}) → ${number.format(trend.currentValue)} (${trend.current}).`,
      `${trend.label}: ${number.format(trend.previousValue)} (${trend.previous}) → ${number.format(trend.currentValue)} (${trend.current}).`));
  }
  // Legacy Gemini output is qualitative and Vietnamese. Facts always come from the source above.
  const qualitative = settings.language === "vi" && narrative
    ? [narrative.summary, ...narrative.interpretations].filter((part) => !/\p{N}/u.test(part)).slice(0, 4)
    : [];
  const overview = [
    local(`Nguồn có ${number.format(profile.rows)} dòng và ${number.format(profile.columns.length)} cột sau xử lý.`,
      `The source contains ${number.format(profile.rows)} rows and ${number.format(profile.columns.length)} columns after processing.`),
    ...(summary.completeness === 1 ? [local("Các ô trong bảng sau xử lý đều có dữ liệu.", "All cells in the processed table are populated.")] : []),
    ...kpis.slice(0, 2).map(([name, value, unit]) => `${name}: ${number.format(Number(value))} ${unit}`),
    ...(recommendations.length ? [local("Ưu tiên kiểm tra các điểm được liệt kê trong phần đề xuất.", "Review the issues listed in the recommendations.")] : []),
  ];
  return {
    labels, domain, period, periodNote, domainNote, overview, kpis: [...overviewRows, ...kpis], trendRows, charts,
    findings, qualitative, recommendations, local,
  };
}
