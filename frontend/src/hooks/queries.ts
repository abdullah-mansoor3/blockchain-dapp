// Server state via TanStack Query: caching, background refetch, polling so new tips show up quickly.
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";

export const keys = {
  creators: (search?: string) => ["creators", search ?? ""] as const,
  creator: (address?: string) => ["creator", address] as const,
  tips: (address?: string) => ["tips", address] as const,
  sentTips: (address?: string) => ["sentTips", address] as const,
  leaderboard: ["leaderboard"] as const,
  stats: ["stats"] as const,
};

export const useCreators = (search?: string) =>
  useQuery({ queryKey: keys.creators(search), queryFn: ({ signal }) => api.creators(search, signal), refetchInterval: 5_000 });

/** retry: false -> a 404 simply means "this wallet is not a creator yet". */
export const useCreator = (address?: string) =>
  useQuery({ queryKey: keys.creator(address), queryFn: ({ signal }) => api.creator(address!, signal), enabled: !!address, retry: false, refetchInterval: 5_000 });

export const useTips = (address?: string) =>
  useQuery({ queryKey: keys.tips(address), queryFn: ({ signal }) => api.tips(address!, signal), enabled: !!address, refetchInterval: 5_000 });

export const useSentTips = (address?: string) =>
  useQuery({ queryKey: keys.sentTips(address), queryFn: ({ signal }) => api.sentTips(address!, signal), enabled: !!address, refetchInterval: 5_000 });

export const useLeaderboard = () => useQuery({ queryKey: keys.leaderboard, queryFn: ({ signal }) => api.leaderboard(signal), refetchInterval: 10_000 });

export const useStats = () => useQuery({ queryKey: keys.stats, queryFn: ({ signal }) => api.stats(signal), refetchInterval: 15_000 });
