import { Router } from "express";
import { z } from "zod";
import type { Db } from "../lib/db.ts";
import { address, currentName, sumWei } from "./common.ts";

const listQuery = z.object({ search: z.string().trim().max(32).optional() });

export function creatorsRouter(db: Db) {
  const r = Router();

  // GET /api/creators?search=ali  -> all creators with tip count and total received
  r.get("/", async (req, res) => {
    const q = listQuery.parse(req.query);
    const rows = await db.creator.findMany({
      include: { renames: true, tips: { select: { amountWei: true } }, event: { select: { confirmed: true } } },
      orderBy: { registeredAt: "asc" },
    });
    const items = rows
      .map((c) => ({
        address: c.address,
        name: currentName(c),
        tipCount: c.tips.length,
        receivedWei: sumWei(c.tips).toString(),
        registeredAt: c.registeredAt,
        confirmed: c.event.confirmed,
      }))
      .filter((c) => !q.search || c.name.toLowerCase().includes(q.search.toLowerCase()));
    res.json(items);
  });

  // GET /api/creators/:address  -> details + balance (= all tips - all withdrawals) + withdrawals
  r.get("/:address", async (req, res) => {
    const addr = address.parse(req.params.address);
    const c = await db.creator.findUnique({
      where: { address: addr },
      include: { renames: true, tips: true, withdrawals: { orderBy: { withdrawnAt: "desc" }, include: { event: { select: { confirmed: true } } } } },
    });
    if (!c) {
      res.status(404).json({ error: "creator not found" });
      return;
    }
    const received = sumWei(c.tips);
    const withdrawn = sumWei(c.withdrawals);
    res.json({
      address: c.address,
      name: currentName(c),
      registeredAt: c.registeredAt,
      tipCount: c.tips.length,
      uniqueFans: new Set(c.tips.map((t) => t.fan)).size,
      receivedWei: received.toString(),
      withdrawnWei: withdrawn.toString(),
      balanceWei: (received - withdrawn).toString(),
      withdrawals: c.withdrawals.map((w) => ({ amountWei: w.amountWei, txHash: w.txHash, withdrawnAt: w.withdrawnAt, confirmed: w.event.confirmed })),
    });
  });

  // GET /api/creators/:address/tips  -> newest first
  r.get("/:address/tips", async (req, res) => {
    const addr = address.parse(req.params.address);
    const tips = await db.tip.findMany({ where: { creator: addr }, orderBy: { tippedAt: "desc" }, include: { event: { select: { confirmed: true } } } });
    res.json(tips.map((t) => ({ fan: t.fan, amountWei: t.amountWei, message: t.message, txHash: t.txHash, tippedAt: t.tippedAt, confirmed: t.event.confirmed })));
  });

  return r;
}
