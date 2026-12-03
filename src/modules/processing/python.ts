import { spawn } from "node:child_process";
import { profileSchema } from "./schema";
import type { ProcessingOptions, formats } from "./result";

const MAX_WORKERS = 3;
let activeWorkers = 0;

const failures: Record<number, string> = { 2: "invalid_csv", 3: "invalid_processing_options", 4: "profile_too_large", 5: "domain_selection_required" };

export function profileCsv(bytes: Buffer) {
  return processDataset(bytes, "csv", { cleaning: "keep", domain: "general", groupBy: undefined });
}

export async function processDataset(bytes: Buffer, format: (typeof formats)[number], options: ProcessingOptions) {
  if (activeWorkers >= MAX_WORKERS) throw new Error("worker_busy");
  activeWorkers++;
  try {
    return await runWorker(bytes, format, options);
  } finally {
    activeWorkers--;
  }
}

async function runWorker(bytes: Buffer, format: (typeof formats)[number], options: ProcessingOptions) {
  const output = await new Promise<string>((resolve, reject) => {
    const worker = spawn(
      /* turbopackIgnore: true */ process.env.PYTHON_BIN || "python3",
      ["processing/profile_csv.py", "--format", format, "--cleaning", options.cleaning, "--domain", options.domain,
        ...(options.groupBy ? ["--group-by=" + options.groupBy] : [])],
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
      else reject(new Error(failures[code ?? 0] ?? "worker_unavailable"));
    });
    worker.stdin.end(bytes);
  });

  return profileSchema.parse(JSON.parse(output));
}
