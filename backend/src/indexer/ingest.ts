// Idempotent event ingestion + projection into read-models.
// Safe to call many times with the same log (webhook retries, reconciler re-scans).
import type { Db } from "../lib/db.ts";
import { logger } from "../lib/logger.ts";
import type { DecodedLog } from "./decode.ts";

export type IngestSource = "WEBHOOK" | "RECONCILER";
export type IngestResult = "applied" | "deferred";

type Tx = Parameters<Parameters<Db["$transaction"]>[0]>[0];

export async function ingest(db: Db, ev: DecodedLog, source: IngestSource): Promise<IngestResult> {
  return db.$transaction(async (tx) => {
    const existing = await tx.chainEvent.findUnique({ where: { id: ev.id } });
    if (existing && existing.blockHash !== ev.blockHash) {
      // Same tx re-included in a different block after a reorg: drop the stale version (cascades to read-models).
      await tx.chainEvent.delete({ where: { id: ev.id } });
    }
    const confirmed = source === "RECONCILER";
    await tx.chainEvent.upsert({
      where: { id: ev.id },
      create: {
        id: ev.id,
        eventName: ev.name,
        blockNumber: ev.blockNumber,
        blockHash: ev.blockHash,
        blockTimestamp: new Date(ev.blockTimestamp * 1000),
        txHash: ev.txHash,
        logIndex: ev.logIndex,
        args: ev.args,
        source,
        confirmed,
      },
      update: confirmed ? { confirmed: true } : {},
    });
    return project(tx, ev);
  });
}

async function project(tx: Tx, ev: DecodedLog): Promise<IngestResult> {
  const at = new Date(ev.blockTimestamp * 1000);
  const parentExists = async (address: string) => Boolean(await tx.creator.findUnique({ where: { address } }));
  // Every write is an upsert keyed by the event id, so processing the same event twice is harmless.
  switch (ev.name) {
    case "CreatorRegistered": {
      const data = { name: ev.args.name, registeredAt: at, eventId: ev.id };
      await tx.creator.upsert({ where: { address: ev.args.creator }, create: { address: ev.args.creator, ...data }, update: data });
      return "applied";
    }
    case "CreatorRenamed": {
      if (!(await parentExists(ev.args.creator))) return defer(ev); // arrived before CreatorRegistered -> reconciler retries
      await tx.creatorRename.upsert({
        where: { id: ev.id },
        create: { id: ev.id, creator: ev.args.creator, name: ev.args.name, renamedAt: at, blockNumber: ev.blockNumber, logIndex: ev.logIndex },
        update: {},
      });
      return "applied";
    }
    case "Tipped": {
      if (!(await parentExists(ev.args.creator))) return defer(ev);
      await tx.tip.upsert({
        where: { id: ev.id },
        create: { id: ev.id, creator: ev.args.creator, fan: ev.args.fan, amountWei: ev.args.amount, message: ev.args.message, txHash: ev.txHash, tippedAt: at },
        update: {},
      });
      return "applied";
    }
    case "Withdrawn": {
      if (!(await parentExists(ev.args.creator))) return defer(ev);
      await tx.withdrawal.upsert({
        where: { id: ev.id },
        create: { id: ev.id, creator: ev.args.creator, amountWei: ev.args.amount, txHash: ev.txHash, withdrawnAt: at },
        update: {},
      });
      return "applied";
    }
  }
}

function defer(ev: DecodedLog): IngestResult {
  // The parent record this event refers to is not indexed yet - out-of-order delivery.
  // The raw event is stored; the reconciler re-applies it when it processes the block range in order.
  logger.warn({ event: ev.name, id: ev.id, args: ev.args }, "projection deferred: parent record not indexed yet");
  return "deferred";
}
