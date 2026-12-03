import { loadReport } from "@/modules/reports/data";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await loadReport((await params).id);
  if (result.status === "missing") return new Response("Không tìm thấy báo cáo.", { status: 404 });
  if (result.status === "error") return new Response("Không thể tải báo cáo.", { status: 503 });

  return Response.json(result.report, {
    headers: {
      "Content-Disposition": 'attachment; filename="bao-cao-' + result.report.id + '.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
