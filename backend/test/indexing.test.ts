// End-to-end backend tests: Alchemy webhook -> PostgreSQL -> REST API, plus reconciler confirmation and reorg handling.
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { Reconciler } from "../src/indexer/reconciler.ts";
import { blockHash, db, encodeLog, FakeChain, resetDb, txHash, webhookDelivery } from "./helpers.ts";

const ALI = "0x00000000000000000000000000000000000000a1"; // creator
const SARA = "0x00000000000000000000000000000000000000b2"; // creator
const FAN = "0x00000000000000000000000000000000000000c3";
const FAN2 = "0x00000000000000000000000000000000000000d4";
const ETH = 10n ** 18n;

function setup() {
  const chain = new FakeChain();
  const reconciler = new Reconciler(db, chain, { deployBlock: 100, confirmations: 2, logChunkBlocks: 10, maxBlocksPerTick: 1000, intervalMs: 1000 });
  const app = createApp({ db, chain, getLastConfirmedBlock: () => reconciler.lastConfirmedBlock() });
  return { chain, reconciler, app };
}

const registered = (creator: string, name: string, block: number, logIndex = 0) => encodeLog("CreatorRegistered", [creator, name], block, logIndex);
const tipped = (creator: string, fan: string, amount: bigint, message: string, block: number, logIndex = 0, hash?: string) =>
  encodeLog("Tipped", [creator, fan, amount, message], block, logIndex, hash);

async function deliver(app: ReturnType<typeof setup>["app"], id: string, block: number, logs: ReturnType<typeof encodeLog>[], hash?: string) {
  const { body, signature } = webhookDelivery(id, block, logs, hash);
  return request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", signature).send(body);
}

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("Alchemy webhook ingestion", () => {
  it("indexes register, tip, rename and withdraw events and serves them via the API", async () => {
    const { app } = setup();
    expect((await deliver(app, "whevt_1", 101, [registered(ALI, "Ali", 101)])).status).toBe(200);
    expect((await deliver(app, "whevt_2", 102, [tipped(ALI, FAN, ETH, "gm", 102), tipped(ALI, FAN2, 2n * ETH, "great work", 102, 1)])).status).toBe(200);
    expect((await deliver(app, "whevt_3", 103, [encodeLog("CreatorRenamed", [ALI, "Ali Khan"], 103), encodeLog("Withdrawn", [ALI, ETH], 103, 1)])).status).toBe(200);

    const list = await request(app).get("/api/creators");
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ address: ALI, name: "Ali Khan", tipCount: 2, receivedWei: (3n * ETH).toString(), confirmed: false });

    const detail = await request(app).get(`/api/creators/${ALI}`);
    expect(detail.body).toMatchObject({
      name: "Ali Khan",
      receivedWei: (3n * ETH).toString(),
      withdrawnWei: ETH.toString(),
      balanceWei: (2n * ETH).toString(),
      uniqueFans: 2,
    });

    const tips = await request(app).get(`/api/creators/${ALI}/tips`);
    expect(tips.body.map((t: { message: string }) => t.message).sort()).toEqual(["gm", "great work"]);

    const mine = await request(app).get(`/api/fans/${FAN2}/tips`);
    expect(mine.body).toEqual([expect.objectContaining({ creator: ALI, creatorName: "Ali Khan", amountWei: (2n * ETH).toString() })]);

    const stats = await request(app).get("/api/stats");
    expect(stats.body).toMatchObject({ creators: 1, tips: 2, uniqueFans: 2, totalTippedWei: (3n * ETH).toString() });
  });

  it("ranks creators and fans on the leaderboard", async () => {
    const { app } = setup();
    await deliver(app, "whevt_1", 101, [registered(ALI, "Ali", 101), registered(SARA, "Sara", 101, 1)]);
    await deliver(app, "whevt_2", 102, [tipped(ALI, FAN, 1n, "a", 102), tipped(SARA, FAN, 5n, "b", 102, 1), tipped(SARA, FAN2, 1n, "c", 102, 2)]);
    const res = await request(app).get("/api/leaderboard?limit=5");
    expect(res.body.topCreators.map((c: { name: string }) => c.name)).toEqual(["Sara", "Ali"]);
    expect(res.body.topCreators[0]).toMatchObject({ rank: 1, totalWei: "6", tipCount: 2 });
    expect(res.body.topFans[0]).toMatchObject({ rank: 1, address: FAN, totalWei: "6" });
  });

  it("rejects forged deliveries", async () => {
    const { app } = setup();
    const { body } = webhookDelivery("whevt_x", 101, [registered(ALI, "Ali", 101)]);
    const res = await request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", "00".repeat(32)).send(body);
    expect(res.status).toBe(401);
    expect(await db.creator.count()).toBe(0);
  });

  it("is idempotent: a retried delivery changes nothing", async () => {
    const { app } = setup();
    const logs = [registered(ALI, "Ali", 101), tipped(ALI, FAN, 10n, "gm", 101, 1)];
    await deliver(app, "whevt_1", 101, logs);
    const again = await deliver(app, "whevt_1", 101, logs);
    expect(again.body).toEqual({ ok: true, duplicate: true });
    expect(await db.chainEvent.count()).toBe(2);
    expect(await db.tip.count()).toBe(1);
  });

  it("defers a tip that arrives before its creator is registered, and the reconciler repairs it", async () => {
    const { app, chain, reconciler } = setup();
    const reg = registered(ALI, "Ali", 101);
    const tip = tipped(ALI, FAN, 10n, "early", 102);
    await deliver(app, "whevt_t", 102, [tip]); // out of order
    expect(await db.tip.count()).toBe(0);

    chain.logs = [reg, tip];
    chain.head = 110;
    await reconciler.tick();
    expect(await db.tip.count()).toBe(1);
  });
});

describe("Reconciler", () => {
  it("backfills history from the deploy block and confirms events", async () => {
    const { chain, reconciler, app } = setup();
    chain.logs = [registered(ALI, "Ali", 101), tipped(ALI, FAN, 10n, "one", 105), tipped(ALI, FAN, 20n, "two", 130)];
    chain.head = 131; // confirmations = 2 -> safe head 129
    const r = await reconciler.tick();
    expect(r).toMatchObject({ from: 100, to: 129 });
    expect(await db.tip.count()).toBe(1); // block 130 not final yet
    expect(await db.chainEvent.count({ where: { confirmed: false } })).toBe(0);

    chain.head = 140;
    await reconciler.tick();
    const detail = await request(app).get(`/api/creators/${ALI}`);
    expect(detail.body.balanceWei).toBe("30");
  });

  it("removes a webhook tip that was reorged out of the canonical chain", async () => {
    const { app, chain, reconciler } = setup();
    const reg = registered(ALI, "Ali", 101);
    const orphan = tipped(ALI, FAN, 99n, "fork", 105, 0, blockHash(105, "f")); // on a fork
    await deliver(app, "whevt_r", 101, [reg]);
    await deliver(app, "whevt_o", 105, [orphan], blockHash(105, "f"));
    expect((await request(app).get(`/api/creators/${ALI}`)).body.tipCount).toBe(1);

    chain.logs = [reg]; // canonical chain: the tip never happened
    chain.head = 120;
    const r = await reconciler.tick();
    expect(r?.removed).toBe(1);
    expect((await request(app).get(`/api/creators/${ALI}`)).body.tipCount).toBe(0);
  });

  it("ignores late webhook retries for blocks already finalized", async () => {
    const { app, chain, reconciler } = setup();
    chain.logs = [registered(ALI, "Ali", 101)];
    chain.head = 150;
    await reconciler.tick(); // finalized up to 148
    await deliver(app, "whevt_late", 120, [encodeLog("Tipped", [ALI, FAN, 1n, "late"], 120, 0, blockHash(120), txHash())]);
    expect(await db.tip.count()).toBe(0); // reconciler data is authoritative for finalized blocks
  });
});

describe("API validation", () => {
  it("returns 400 for invalid input and 404 for unknown resources", async () => {
    const { app } = setup();
    expect((await request(app).get("/api/creators/not-an-address")).status).toBe(400);
    expect((await request(app).get("/api/fans/0x123/tips")).status).toBe(400);
    expect((await request(app).get("/api/leaderboard?limit=1000")).status).toBe(400);
    expect((await request(app).get(`/api/creators/${SARA}`)).status).toBe(404);
    expect((await request(app).get("/api/nope")).status).toBe(404);
  });
});
