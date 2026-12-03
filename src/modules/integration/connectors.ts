import { z } from "zod";
import { Agent, request } from "node:https";
import { resolve4 } from "node:dns/promises";
import { BlockList } from "node:net";
import { MAX_UPLOAD_BYTES, uploadFormat, validateUpload } from "@/modules/processing/schema";
import type { AuthKind, SourceConfiguration, SourceType } from "./schema";

export type DataError = "invalid_data" | "timeout" | "rate_limited" | "connection_failed";
export class ConnectorError extends Error {
  constructor(readonly code: DataError) { super(code); }
}

type Input = { type: SourceType; configuration: SourceConfiguration; authentication: AuthKind; form: FormData };
type Payload = { format: "csv" | "xlsx" | "json"; bytes: Buffer; splitAt?: number };

interface Connector {
  fetchData(input: Input): Promise<Payload>;
}

const fileConnector: Connector = {
  async fetchData({ form, type, configuration }) {
    const file = form.get("file");
    const format = validateUpload(file) ? uploadFormat(file.name) : undefined;
    if (!(file instanceof File) || !format || format !== type) throw new ConnectorError("invalid_data");
    const bytes = Buffer.from(await file.arrayBuffer());
    const second = form.get("file2");
    if (!(second instanceof File) || !second.name) return { format, bytes };
    if (!configuration.recordKey || !validateUpload(second) || uploadFormat(second.name) !== format ||
        file.size + second.size > MAX_UPLOAD_BYTES) throw new ConnectorError("invalid_data");
    return { format, bytes: Buffer.concat([bytes, Buffer.from(await second.arrayBuffer())]), splitAt: bytes.length };
  },
};

const nonPublic = new BlockList();
for (const [ip, bits] of [
  ["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],
  ["169.254.0.0",16],["172.16.0.0",12],["192.0.0.0",24],["192.0.2.0",24],
  ["192.88.99.0",24],["192.168.0.0",16],["198.18.0.0",15],["198.51.100.0",24],
  ["203.0.113.0",24],["224.0.0.0",3],
] as const) nonPublic.addSubnet(ip,bits);

export async function publicAddress(host: string, resolve: (hostname: string) => Promise<string[]> = resolve4) {
  const addresses = await resolve(host);
  if (!addresses.length || addresses.some((ip) => nonPublic.check(ip, "ipv4"))) {
    throw new ConnectorError("connection_failed");
  }
  return addresses[0];
}

export function verifyEndpoint(endpoint: string, allowed: string | undefined, method: "GET" | "POST", postHosts: string | undefined) {
  const url = new URL(endpoint);
  const hosts = (allowed ?? "").split(",").map((item) => item.trim().toLowerCase());
  const writes = (postHosts ?? "").split(",").map((item) => item.trim().toLowerCase());
  if (url.protocol !== "https:" || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(url.hostname) ||
      url.port || url.username || url.password || url.search || url.hash ||
      !hosts.includes(url.hostname) || (method === "POST" && !writes.includes(url.hostname))) {
    throw new ConnectorError("connection_failed");
  }
  return url;
}

const directAgent = new Agent({ keepAlive: false, maxSockets: 3, maxTotalSockets: 12 });

export function requestJson(url: URL, ip: string, method: string, headers: Record<string, string>, body: string | undefined, signal: AbortSignal, maxBytes: number, agent = directAgent) {
  return new Promise<{ data: unknown; size: number }>((resolve, reject) => {
    const upstream = request(url, {
      method, headers, signal, agent, family: 4,
      lookup: (_, options, done) => {
        if (options.all) done(null, [{ address: ip, family: 4 }]);
        else done(null, ip, 4);
      },
    }, (response) => {
      const status = response.statusCode ?? 500;
      if (status < 200 || status >= 300 || !/^application\/(?:json|[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(response.headers["content-type"] ?? "")) {
        response.destroy();
        reject(new ConnectorError(status === 429 ? "rate_limited" : status >= 200 && status < 300 ? "invalid_data" : "connection_failed"));
        return;
      }
      let size = 0;
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) {
          reject(new ConnectorError("invalid_data"));
          response.destroy();
        } else chunks.push(chunk);
      });
      response.on("error", reject);
      response.on("end", () => {
        try {
          resolve({ data: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))), size });
        } catch {
          reject(new ConnectorError("invalid_data"));
        }
      });
    });
    upstream.on("error", reject);
    upstream.end(body);
  });
}

const paramsSchema = z.record(z.string().regex(/^[A-Za-z0-9_.-]{1,50}$/), z.string().max(300));
const headerSchema = z.record(z.string().regex(/^x-client-[a-z0-9-]{1,30}$/), z.string().max(300).regex(/^[\x20-\x7e]*$/));
const recordSchema = z.array(z.record(z.string().max(100), z.union([z.string(), z.number(), z.boolean(), z.null()]))).max(25_000);

function jsonField(form: FormData, name: string) {
  try {
    const value = form.get(name);
    if (typeof value !== "string" || value.length > 6000) throw new ConnectorError("invalid_data");
    return JSON.parse(value || "{}") as unknown;
  } catch {
    throw new ConnectorError("invalid_data");
  }
}

export function authorization(kind: AuthKind, form: FormData): Record<string, string> {
  const value = form.get("credential");
  if (kind === "none") return {};
  if (typeof value !== "string" || !/^[\x21-\x7e]{1,1000}$/.test(value)) throw new ConnectorError("invalid_data");
  if (kind === "api_key") return { "x-api-key": value };
  if (kind === "basic") {
    if (!value.includes(":")) throw new ConnectorError("invalid_data");
    return { authorization: "Basic " + Buffer.from(value).toString("base64") };
  }
  return { authorization: "Bearer " + value };
}

export function recordsAt(value: unknown, path: string) {
  let current = value;
  for (const key of path ? path.split(".") : []) {
    if (!current || typeof current !== "object" || !Object.hasOwn(current, key)) throw new ConnectorError("invalid_data");
    current = (current as Record<string, unknown>)[key];
  }
  const parsed = recordSchema.safeParse(current);
  if (!parsed.success) throw new ConnectorError("invalid_data");
  return parsed.data;
}

const restConnector: Connector = {
  async fetchData({ configuration, authentication, form }) {
    const config = configuration.rest;
    if (!config) throw new ConnectorError("invalid_data");
    const url = verifyEndpoint(config.endpoint, process.env.DATA_CONNECTOR_HOSTS, config.method, process.env.DATA_CONNECTOR_POST_HOSTS);
    const query = paramsSchema.safeParse(jsonField(form, "query"));
    const custom = headerSchema.safeParse(jsonField(form, "headers"));
    if (!query.success || !custom.success || Object.keys(query.data).length > 16 || Object.keys(custom.data).length > 8) {
      throw new ConnectorError("invalid_data");
    }
    const auth = authorization(authentication, form);
    const headers: Record<string, string> = { accept: "application/json", "user-agent": "ai-reporting-connector/1.0", ...custom.data, ...auth };
    const rawCredential = authentication === "none" ? null : form.get("credential");
    const secrets = [...Object.values(auth), ...(typeof rawCredential === "string" ? [rawCredential] : [])];
    const body = config.method === "POST" ? JSON.stringify(jsonField(form, "body")) : undefined;
    if (body) headers["content-type"] = "application/json";
    const signal = AbortSignal.timeout(8000);
    let remaining = MAX_UPLOAD_BYTES;
    const rows: ReturnType<typeof recordsAt> = [];
    try {
      const ip = await publicAddress(url.hostname, (host) => Promise.race([
        resolve4(host),
        new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })),
      ]));
      for (const [key, value] of Object.entries(query.data)) url.searchParams.set(key, value);
      for (let page = 1; page <= config.pages; page++) {
        if (config.pageParameter) url.searchParams.set(config.pageParameter, String(page));
        const result = await requestJson(url, ip, config.method, headers, body, signal, remaining);
        remaining -= result.size;
        const items = recordsAt(result.data, config.recordsPath);
        if (secrets.length && items.some((row) => Object.entries(row).some(([key, value]) =>
          secrets.some((secret) => key === secret || (typeof value === "string" && (value === secret ||
            (secret.length >= 8 && value.includes(secret))))),
        ))) throw new ConnectorError("invalid_data");
        if (!items.length) break;
        rows.push(...items);
        if (rows.length > 25_000) throw new ConnectorError("invalid_data");
      }
      const bytes = Buffer.from(JSON.stringify(rows));
      if (!rows.length || bytes.length > MAX_UPLOAD_BYTES) throw new ConnectorError("invalid_data");
      return { format: "json", bytes };
    } catch (error) {
      if (error instanceof ConnectorError) throw error;
      throw new ConnectorError(signal.aborted ? "timeout" : "connection_failed");
    }
  },
};

export const connectors = { csv: fileConnector, xlsx: fileConnector, json: fileConnector, rest: restConnector } satisfies Record<SourceType, Connector>;

// Future authenticated cloud and read-only database drivers use this same bounded contract.
export type { Connector, Payload };
