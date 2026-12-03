import type { EditionSettings, Section } from "./schema";
import type { generateEdition, TableRow } from "./engine";

type Report = ReturnType<typeof generateEdition>;
export type EditionTable = { section: Section; name: string; rows: TableRow[] };

export function editionTables(report: Report, settings: EditionSettings): EditionTable[] {
  const { local, labels } = report;
  const tables: EditionTable[] = [{
    section: "kpis", name: labels.kpis, rows: [
      [local("Chỉ số", "Metric"), local("Giá trị", "Value"), local("Đơn vị", "Unit"),
        local("Trạng thái", "Status"), local("Cách tính", "Definition")],
      ...report.kpis,
    ],
  }];
  if (report.trendRows.length) tables.push({
    section: "kpis", name: local("So sánh kỳ", "Period comparison"), rows: [
      [local("Chỉ số", "Metric"), local("Kỳ trước", "Previous period"), local("Giá trị trước", "Previous value"),
        local("Kỳ gần nhất", "Latest period"), local("Giá trị hiện tại", "Latest value"), local("Thay đổi (%)", "Change (%)")],
      ...report.trendRows,
    ],
  });
  for (const chart of report.charts) tables.push({
    section: "charts", name: chart.title, rows: [[local("Nhãn", "Label"), local("Giá trị", "Value")],
      ...chart.points.map(({ label, value }) => [label, value])],
  });
  if (report.recommendations.length) tables.push({
    section: "recommendations", name: labels.recommendations, rows: [
      [local("Vấn đề", "Issue"), local("Dữ kiện", "Evidence"), local("Nguyên nhân", "Cause"), local("Hành động", "Action"),
        local("Ưu tiên", "Priority"), local("KPI theo dõi", "Tracking KPI")],
      ...report.recommendations.map(({ issue, evidence, action, priority, tracking }) =>
        [issue, evidence, local("Chưa xác minh", "Unverified"), action, priority, tracking]),
    ],
  });
  return tables.filter(({ section }) => settings.visible.includes(section));
}

export function narrativeLines(report: Report, section: Section) {
  if (section === "summary") return report.overview;
  if (section === "insights") return [
    ...report.findings,
    ...(report.qualitative.length ? [
      report.local("Diễn giải Gemini cần đối chiếu với số liệu nguồn:", "Gemini interpretation:"),
      ...report.qualitative,
    ] : []),
  ];
  return [];
}

export const audienceNames = {
  personal: ["Cá nhân", "Individual"], staff: ["Nhân viên", "Staff"],
  leader: ["Trưởng nhóm", "Team leader"], manager: ["Quản lý", "Manager"],
  owner: ["Chủ doanh nghiệp", "Business owner"],
} as const;
