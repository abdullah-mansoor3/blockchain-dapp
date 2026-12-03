import { Contract, Interface, type Signer } from "ethers";
import { CONTRACT_ABI, CONTRACT_ADDRESS } from "../generated/contract";

export const contractInterface = new Interface(CONTRACT_ABI);
export const isContractConfigured = !/^0x0{40}$/.test(CONTRACT_ADDRESS);

export function appContract(signer: Signer) {
  return new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
}

const FRIENDLY: Record<string, string> = {
  AlreadyRegistered: "This wallet is already registered as a creator.",
  NotRegistered: "That address is not a registered creator (register first).",
  InvalidName: "Name must be 1–32 characters.",
  MessageTooLong: "Message must be at most 140 characters.",
  ZeroTip: "Enter an amount greater than 0.",
  CannotTipYourself: "You can't tip yourself.",
  NothingToWithdraw: "You have no tips to withdraw yet.",
  TransferFailed: "The ETH transfer to your wallet failed.",
};

/** Turn wallet / RPC / contract errors into a sentence a user understands. */
export function explainError(err: unknown): string {
  const e = err as { code?: string | number; data?: string; info?: { error?: { data?: string; code?: number } }; shortMessage?: string; message?: string };
  if (e.code === "ACTION_REJECTED" || e.code === 4001 || e.info?.error?.code === 4001) return "You rejected the request in your wallet.";
  if (e.code === "INSUFFICIENT_FUNDS") return "Not enough SepoliaETH to pay for gas. Get some from a faucet.";
  const data = e.data ?? e.info?.error?.data;
  if (typeof data === "string" && data.startsWith("0x") && data.length >= 10) {
    try {
      const parsed = contractInterface.parseError(data);
      if (parsed) return FRIENDLY[parsed.name] ?? `Contract rejected the transaction: ${parsed.name}`;
    } catch {
      /* not one of our errors */
    }
  }
  return e.shortMessage ?? e.message ?? "Something went wrong.";
}
