import { loadReport } from "@/modules/reports/data";
import { exportExcel } from "@/modules/exports/excel";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await loadReport(id);
  if (result.status === "missing") return new Response("Không tìm thấy báo cáo.", { status: 404 });
  if (result.status === "error") return new Response("Không thể tải báo cáo.", { status: 503 });

  try {
    const content = await exportExcel(result.report.source_name, result.report.profile);
    return new Response(new Uint8Array(content), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="bao-cao-' + result.report.id + '.xlsx"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Không thể tạo tệp Excel.", { status: 500 });
  }
}
