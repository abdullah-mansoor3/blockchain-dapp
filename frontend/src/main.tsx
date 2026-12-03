import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { isContractConfigured } from "./lib/contract";
import { CreatorPage } from "./pages/CreatorPage";
import { CreatorsPage } from "./pages/CreatorsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { WalletProvider } from "./wallet/WalletProvider";
import "./styles.css";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 3_000 } } });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isContractConfigured ? (
      <QueryClientProvider client={queryClient}>
        <WalletProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<CreatorsPage />} />
                <Route path="creators/:address" element={<CreatorPage />} />
                <Route path="leaderboard" element={<LeaderboardPage />} />
                <Route path="me" element={<DashboardPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </WalletProvider>
      </QueryClientProvider>
    ) : (
      <main className="app">
        <h1>🫙 Tip Jar</h1>
        <p className="error">
          No contract address yet. Deploy the contract (<code>npm run deploy:sepolia</code>), run <code>npm run export</code>, then restart the frontend.
        </p>
      </main>
    )}
  </StrictMode>,
);
