import { isAddress } from "ethers";
import { z } from "zod";

/** A valid Ethereum address, normalised to lower case (invalid -> zod error -> 400). */
export const address = z.string().refine((a) => isAddress(a), "invalid address").transform((a) => a.toLowerCase());

/** Sum wei amounts stored as strings (uint256 never fits in a JS number). */
export const sumWei = (rows: { amountWei: string }[]) => rows.reduce((s, r) => s + BigInt(r.amountWei), 0n);

/** The current display name: the latest rename (by block, then log index), else the name used at registration. */
export function currentName(c: { name: string; renames: { name: string; blockNumber: number; logIndex: number }[] }) {
  const latest = [...c.renames].sort((a, b) => b.blockNumber - a.blockNumber || b.logIndex - a.logIndex)[0];
  return latest ? latest.name : c.name;
}
