import { contractInterface, type RawLog } from "../lib/chain.ts";

export type AppEvent =
  | { name: "CreatorRegistered"; args: { creator: string; name: string } }
  | { name: "CreatorRenamed"; args: { creator: string; name: string } }
  | { name: "Tipped"; args: { creator: string; fan: string; amount: string; message: string } }
  | { name: "Withdrawn"; args: { creator: string; amount: string } };

export type DecodedLog = AppEvent & {
  id: string; // `${txHash}:${logIndex}`
  blockNumber: number;
  blockHash: string;
  blockTimestamp: number;
  txHash: string;
  logIndex: number;
};

/** Decode one of OUR four TipJar events; returns null for anything else. Addresses lower-case, uint256 as string. */
export function decodeLog(log: RawLog, blockTimestamp: number): DecodedLog | null {
  let parsed;
  try {
    parsed = contractInterface.parseLog({ topics: log.topics, data: log.data });
  } catch {
    return null;
  }
  if (!parsed) return null;

  const base = {
    id: `${log.transactionHash.toLowerCase()}:${log.logIndex}`,
    blockNumber: log.blockNumber,
    blockHash: log.blockHash.toLowerCase(),
    blockTimestamp,
    txHash: log.transactionHash.toLowerCase(),
    logIndex: log.logIndex,
  };
  const a = parsed.args;
  switch (parsed.name) {
    case "CreatorRegistered":
      return { ...base, name: "CreatorRegistered", args: { creator: String(a.creator).toLowerCase(), name: String(a.name) } };
    case "CreatorRenamed":
      return { ...base, name: "CreatorRenamed", args: { creator: String(a.creator).toLowerCase(), name: String(a.name) } };
    case "Tipped":
      return {
        ...base,
        name: "Tipped",
        args: { creator: String(a.creator).toLowerCase(), fan: String(a.fan).toLowerCase(), amount: a.amount.toString(), message: String(a.message) },
      };
    case "Withdrawn":
      return { ...base, name: "Withdrawn", args: { creator: String(a.creator).toLowerCase(), amount: a.amount.toString() } };
    default:
      return null;
  }
}
