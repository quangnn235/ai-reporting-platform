import "server-only";
import { randomUUID } from "node:crypto";
import type { Payload } from "./connectors";

const previews = new Map<string, { owner: string; source: string; config: string; expires: number; payload: Payload }>();
const apiWindow = new Map<string, { count: number; expires: number }>();

export function storePreview(owner: string, source: string, config: string, payload: Payload) {
  const now = Date.now();
  for (const [id, value] of previews) if (value.expires < now) previews.delete(id);
  if (previews.size >= 8) previews.delete(previews.keys().next().value!);
  const token = randomUUID();
  previews.set(token, { owner, source, config, payload, expires: now + 120_000 });
  setTimeout(() => previews.delete(token), 120_000).unref();
  return token;
}

export function getPreview(token: string, owner: string, source: string, config: string) {
  const value = previews.get(token);
  if (value && value.owner === owner && value.source === source && value.config === config && value.expires > Date.now()) {
    return value.payload;
  }
  return null;
}

export function removePreview(token: string) {
  previews.delete(token);
}

export function invalidatePreviews(owner: string, source: string) {
  for (const [token, value] of previews) {
    if (value.owner === owner && value.source === source) previews.delete(token);
  }
}

export function permitApi(owner: string) {
  const now = Date.now();
  for (const [key, value] of apiWindow) if (value.expires < now) apiWindow.delete(key);
  const entry = apiWindow.get(owner);
  if (entry) {
    if (entry.count >= 6) return false;
    entry.count++;
    return true;
  }
  if (apiWindow.size >= 1000) return false;
  apiWindow.set(owner, { count: 1, expires: now + 60_000 });
  return true;
}
