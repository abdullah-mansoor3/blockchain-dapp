// Typed client for the Express backend. The frontend never reads the chain for data - the backend is the read layer.
import { API_URL } from "../config";
import type { CreatorDetail, CreatorSummary, Leaderboard, SentTip, Stats, TipItem } from "./types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { signal, headers: { accept: "application/json" } });
  } catch {
    throw new ApiError(0, "Cannot reach the backend. Is it running?");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  creators: (search?: string, signal?: AbortSignal) =>
    get<CreatorSummary[]>(`/api/creators${search ? `?search=${encodeURIComponent(search)}` : ""}`, signal),
  creator: (address: string, signal?: AbortSignal) => get<CreatorDetail>(`/api/creators/${address}`, signal),
  tips: (address: string, signal?: AbortSignal) => get<TipItem[]>(`/api/creators/${address}/tips`, signal),
  sentTips: (address: string, signal?: AbortSignal) => get<SentTip[]>(`/api/fans/${address}/tips`, signal),
  leaderboard: (signal?: AbortSignal) => get<Leaderboard>("/api/leaderboard?limit=10", signal),
  stats: (signal?: AbortSignal) => get<Stats>("/api/stats", signal),
};
