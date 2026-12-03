import writeExcelFile, { type SheetData } from "write-excel-file/node";
import type { DataProfile } from "@/modules/processing/schema";

export async function exportExcel(sourceName: string, profile: DataProfile) {
  const overview: SheetData = [
    ["Tên tệp", sourceName], ["Số dòng", profile.rows], ["Số cột", profile.columns.length],
  ];
  const headers = ["Tên cột", "Ô thiếu", "Giá trị duy nhất", "Độ đầy đủ", "Nhỏ nhất", "Lớn nhất", "Trung bình"];
  const columns: SheetData = [headers.map((value) => ({ value, fontWeight: "bold" }))];

  for (const { name, missing, unique, numeric } of profile.columns) {
    columns.push([name, missing, unique, { value: (profile.rows - missing) / profile.rows, format: "0.0%" },
      numeric?.min ?? null, numeric?.max ?? null, numeric?.mean ?? null]);
  }

  return writeExcelFile([
    { sheet: "Tổng quan", data: overview, columns: [{ width: 24 }, { width: 40 }] },
    { sheet: "Thống kê cột", data: columns, columns: [{ width: 32 }, ...headers.slice(1).map(() => ({ width: 20 }))] },
  ]).toBuffer();
}
