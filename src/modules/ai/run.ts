import { z } from "zod";
import type { AiPayload } from "./payload";
import type { AiProvider, ProviderResult } from "./provider";

export const reservationStatus = ["missing", "already_done", "pending", "account_limit", "system_limit", "provider_limit"] as const;

export const reservationSchema = z.union([
  z.object({ status: z.literal("reserved"), id: z.uuid() }),
  z.object({ status: z.enum(reservationStatus) }),
]);

type Ledger = {
  reserve(): Promise<z.infer<typeof reservationSchema>>;
  finish(id: string, result: ProviderResult): Promise<void>;
};

export async function runAnalysis(payload: AiPayload, provider: AiProvider, ledger: Ledger) {
  const reservation = await ledger.reserve();
  if (reservation.status !== "reserved") return reservation.status;

  let result: ProviderResult;
  try {
    result = await provider.generate(payload);
  } catch {
    result = { status: "provider_error" };
  }

  await ledger.finish(reservation.id, result);
  return result.status;
}
