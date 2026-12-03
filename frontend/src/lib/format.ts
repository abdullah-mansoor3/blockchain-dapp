import { formatEther } from "ethers";

/** "1500000000000000" wei -> "0.0015 ETH" */
export const eth = (wei: string) => `${formatEther(BigInt(wei))} ETH`;
export const when = (iso: string) => new Date(iso).toLocaleString();
