import { spawn } from "node:child_process";
import { profileSchema } from "./schema";

export async function profileCsv(bytes: Buffer) {
  const output = await new Promise<string>((resolve, reject) => {
    const worker = spawn(
      /* turbopackIgnore: true */ process.env.PYTHON_BIN || "python3",
      ["processing/profile_csv.py"],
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
      if (result.length > 32_768) {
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
      else reject(new Error(code === 2 ? "invalid_csv" : "worker_unavailable"));
    });
    worker.stdin.end(bytes);
  });

  return profileSchema.parse(JSON.parse(output));
}
