// Types of the backend API responses (keep in sync with backend/src/api). Wei amounts are strings (uint256).
export interface CreatorSummary {
  address: string;
  name: string;
  tipCount: number;
  receivedWei: string;
  registeredAt: string;
  confirmed: boolean;
}

export interface CreatorDetail {
  address: string;
  name: string;
  registeredAt: string;
  tipCount: number;
  uniqueFans: number;
  receivedWei: string;
  withdrawnWei: string;
  balanceWei: string;
  withdrawals: { amountWei: string; txHash: string; withdrawnAt: string; confirmed: boolean }[];
}

export interface TipItem {
  fan: string;
  amountWei: string;
  message: string;
  txHash: string;
  tippedAt: string;
  confirmed: boolean;
}

export interface SentTip {
  creator: string;
  creatorName: string;
  amountWei: string;
  message: string;
  txHash: string;
  tippedAt: string;
  confirmed: boolean;
}

export interface LeaderRow {
  rank: number;
  address: string;
  name: string | null;
  totalWei: string;
  tipCount: number;
}

export interface Leaderboard {
  topCreators: LeaderRow[];
  topFans: LeaderRow[];
}

export interface Stats {
  creators: number;
  tips: number;
  uniqueFans: number;
  totalTippedWei: string;
  sync: { lastConfirmedBlock: number; chainHead: number | null; lagBlocks: number | null; webhookEnabled: boolean };
}
