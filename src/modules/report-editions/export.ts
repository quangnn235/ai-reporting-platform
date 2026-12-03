import writeExcelFile from "write-excel-file/node";
import { sections, type EditionSettings } from "./schema";
import type { generateEdition, TableRow } from "./engine";
import { audienceNames, editionTables, narrativeLines } from "./tables";

export function editionRows(report: ReturnType<typeof generateEdition>, settings: EditionSettings, updatedAt: string, source: string): TableRow[] {
  const { local } = report;
  const rows: TableRow[] = [
    [local("Báo cáo", "Report"), settings.title], [local("Lĩnh vực", "Domain"), report.domain],
    [local("Nguồn", "Source"), source], [local("Cập nhật", "Updated"), updatedAt],
    [local("Kỳ báo cáo", "Period"), report.period],
    [local("Đối tượng", "Audience"), audienceNames[settings.audience][settings.language === "vi" ? 0 : 1]],
  ];
  if (settings.goal) rows.push([local("Mục tiêu", "Goal"), settings.goal]);
  if (report.periodNote) rows.push([report.periodNote]);
  if (report.domainNote) rows.push([report.domainNote]);
  const tables = editionTables(report, settings);
  for (const section of sections.filter((item) => settings.visible.includes(item))) {
    rows.push([], [report.labels[section]]);
    for (const line of narrativeLines(report, section)) rows.push([line]);
    for (const table of tables.filter((part) => part.section === section)) rows.push([table.name], ...table.rows);
    if (section === "recommendations" && report.recommendations.length) {
      rows.push([local("Nguyên nhân chưa được xác minh.", "Causes remain unverified.")]);
    }
    const override = settings.overrides[section as keyof EditionSettings["overrides"]];
    if (override) rows.push([local("Ghi chú của người dùng", "User note"), override]);
  }
  return rows;
}

export function exportEditionCsv(rows: TableRow[]) {
  return "\uFEFF" + rows.map((row) => row.map((cell) => {
    if (cell === null) return "";
    if (typeof cell === "number") return String(cell);
    // Spreadsheet applications may evaluate untrusted text as a formula.
    const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(cell) ? "'" + cell : cell;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
}

export function exportEditionExcel(rows: TableRow[]) {
  const [header = [], ...body] = rows;
  const data = [header.map((value) => value === null ? null : { value, fontWeight: "bold" as const }), ...body];
  return writeExcelFile(data, {
    sheet: "Report", columns: [{ width: 38 }, { width: 32 }, { width: 24 }, { width: 24 }, { width: 40 }, { width: 20 }, { width: 20 }],
  }).toBuffer();
}
