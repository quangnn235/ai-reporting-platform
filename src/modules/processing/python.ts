import { spawn } from "node:child_process";
import { discoverySchema, type SourceConfiguration } from "@/modules/integration/schema";
import { profileSchema } from "./schema";
import type { ProcessingOptions, formats } from "./result";

const MAX_WORKERS = 3;
let activeWorkers = 0;

const failures: Record<number, string> = { 2: "invalid_csv", 3: "invalid_processing_options", 4: "profile_too_large", 5: "domain_selection_required" };

export function profileCsv(bytes: Buffer) {
  return processDataset(bytes, "csv", { cleaning: "keep", domain: "general", groupBy: undefined });
}

type Format = (typeof formats)[number];
type SourceFields = Pick<SourceConfiguration, "sheet" | "range" | "mapping" | "recordKey"> & { splitAt?: number };

const sourceArgs = (source?: SourceFields) => source ? ["--source", JSON.stringify({
  sheet: source.sheet, range: source.range, mapping: source.mapping, recordKey: source.recordKey, splitAt: source.splitAt,
})] : [];

export async function processDataset(bytes: Buffer, format: Format, options: ProcessingOptions, source?: SourceFields) {
  const args = ["--cleaning", options.cleaning, "--domain", options.domain, ...sourceArgs(source)];
  if (options.groupBy) args.push("--group-by=" + options.groupBy);
  return profileSchema.parse(await withWorker(bytes, format, args));
}

export async function discoverDataset(bytes: Buffer, format: Format, source: SourceFields) {
  return discoverySchema.parse(await withWorker(bytes, format, ["--discover", ...sourceArgs(source)]));
}

async function withWorker(bytes: Buffer, format: Format, args: string[]) {
  if (activeWorkers >= MAX_WORKERS) throw new Error("worker_busy");
  activeWorkers++;
  try {
    return await runWorker(bytes, format, args);
  } finally {
    activeWorkers--;
  }
}

async function runWorker(bytes: Buffer, format: Format, args: string[]) {
  const output = await new Promise<string>((resolve, reject) => {
    const worker = spawn(
      /* turbopackIgnore: true */ process.env.PYTHON_BIN || "python3",
      ["processing/profile_csv.py", "--format", format, ...args],
      {
        stdio: ["pipe", "pipe", "ignore"],
        timeout: 15_000,
        killSignal: "SIGKILL",
      },
    );
    let result = "";
    worker.stdout.setEncoding("utf8");
    worker.stdout.on("data", (chunk: string) => {
      result += chunk;
      if (Buffer.byteLength(result, "utf8") > 32_768) {
        worker.kill("SIGKILL");
        reject(new Error("worker_output"));
      }
    });
    worker.on("error", reject);
    worker.stdin.on("error", () => {
      // A worker that exits early is classified by its exit code.
    });
    worker.on("close", (code) => {
      if (code === 0) resolve(result);
      else if (code === 6) {
        try {
          const { error, row, column } = JSON.parse(result);
          if (error === "merge_identity") return reject(new Error("Ghép tệp cần cùng schema và cột định danh không rỗng, không trùng."));
          if (error === "type_conversion") return reject(new Error(`Dòng ${row}, cột ${column}: giá trị không chuyển được sang kiểu đã chọn.`));
        } catch {
          // An invalid worker result falls back to the mapping error.
        }
        reject(new Error("Cột ánh xạ không hợp lệ hoặc trùng tên. Hãy kiểm tra tên cột và giữ ít nhất một cột."));
      } else reject(new Error(failures[code ?? 0] ?? "worker_unavailable"));
    });
    worker.stdin.end(bytes);
  });

  return JSON.parse(output) as unknown;
}
