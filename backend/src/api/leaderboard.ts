import { Router } from "express";
import { z } from "zod";
import type { Db } from "../lib/db.ts";
import { address, currentName } from "./common.ts";

const limitQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) });

/** Group tips by a key and add up their amounts (BigInt, because wei). Sorted by total, highest first. */
function totals(tips: { amountWei: string }[], key: (t: never) => string) {
  const map = new Map<string, { totalWei: bigint; tipCount: number }>();
  for (const t of tips) {
    const k = key(t as never);
    const cur = map.get(k) ?? { totalWei: 0n, tipCount: 0 };
    cur.totalWei += BigInt(t.amountWei);
    cur.tipCount += 1;
    map.set(k, cur);
  }
  return [...map.entries()].sort((a, b) => (b[1].totalWei > a[1].totalWei ? 1 : b[1].totalWei < a[1].totalWei ? -1 : b[1].tipCount - a[1].tipCount));
}

// GET /api/leaderboard?limit=10  -> top creators (by ETH received) and top fans (by ETH given)  [stretch feature]
export function leaderboardRouter(db: Db) {
  const r = Router();
  r.get("/", async (req, res) => {
    const { limit } = limitQuery.parse(req.query);
    const [tips, creators] = await Promise.all([
      db.tip.findMany({ select: { creator: true, fan: true, amountWei: true } }),
      db.creator.findMany({ include: { renames: true } }),
    ]);
    const names = new Map(creators.map((c) => [c.address, currentName(c)]));
    res.json({
      topCreators: totals(tips, (t: { creator: string }) => t.creator)
        .slice(0, limit)
        .map(([addr, v], i) => ({ rank: i + 1, address: addr, name: names.get(addr) ?? null, totalWei: v.totalWei.toString(), tipCount: v.tipCount })),
      topFans: totals(tips, (t: { fan: string }) => t.fan)
        .slice(0, limit)
        .map(([addr, v], i) => ({ rank: i + 1, address: addr, name: names.get(addr) ?? null, totalWei: v.totalWei.toString(), tipCount: v.tipCount })),
    });
  });
  return r;
}

// GET /api/fans/:address/tips  -> every tip this wallet has sent ("My tips" page)
export function fansRouter(db: Db) {
  const r = Router();
  r.get("/:address/tips", async (req, res) => {
    const addr = address.parse(req.params.address);
    const tips = await db.tip.findMany({
      where: { fan: addr },
      orderBy: { tippedAt: "desc" },
      include: { event: { select: { confirmed: true } }, creatorRef: { include: { renames: true } } },
    });
    res.json(
      tips.map((t) => ({
        creator: t.creator,
        creatorName: currentName(t.creatorRef),
        amountWei: t.amountWei,
        message: t.message,
        txHash: t.txHash,
        tippedAt: t.tippedAt,
        confirmed: t.event.confirmed,
      })),
    );
  });
  return r;
}
