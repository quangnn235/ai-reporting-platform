import { loadEdition } from "@/modules/report-editions/data";
import { editionRows, exportEditionCsv, exportEditionExcel } from "@/modules/report-editions/export";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; format: string }> }) {
  const { id, format } = await params;
  if (format !== "csv" && format !== "xlsx") return new Response(null, { status: 404 });
  const result = await loadEdition(id);
  if (result.status === "missing") return new Response(null, { status: 404 });
  if (result.status === "error") return new Response(null, { status: 503 });

  try {
    const rows = editionRows(result.report, result.edition.settings, result.edition.updated_at, result.source.source_name);
    const body = format === "csv" ? exportEditionCsv(rows) : new Uint8Array(await exportEditionExcel(rows));
    return new Response(body, { headers: {
      "Content-Type": format === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="bao-cao-' + id + "." + format + '"',
      "Cache-Control": "private, no-store",
    } });
  } catch {
    return new Response("Không tạo được tệp báo cáo.", { status: 500 });
  }
}
