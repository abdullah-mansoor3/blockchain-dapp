import { NavLink, Outlet } from "react-router";
import { useStats } from "../hooks/queries";
import { eth } from "../lib/format";
import { useWallet } from "../wallet/WalletProvider";
import { ConnectButton } from "./ConnectButton";

export function Layout() {
  const { account, error } = useWallet();
  const { data: stats } = useStats();
  return (
    <div className="app">
      <header>
        <NavLink to="/" className="brand">
          🫙 Tip Jar
        </NavLink>
        <nav>
          <NavLink to="/" end>
            Creators
          </NavLink>
          <NavLink to="/leaderboard">Leaderboard</NavLink>
          {account && <NavLink to="/me">My dashboard</NavLink>}
        </nav>
        <ConnectButton />
      </header>
      {error && <p className="error banner">{error}</p>}
      <main>
        <Outlet />
      </main>
      <footer className="muted">
        {stats
          ? `${stats.creators} creators · ${stats.tips} tips · ${stats.uniqueFans} fans · ${eth(stats.totalTippedWei)} tipped · indexed to block ${stats.sync.lastConfirmedBlock}${stats.sync.lagBlocks !== null ? ` (${stats.sync.lagBlocks} behind head)` : ""}`
          : "connecting to backend…"}
      </footer>
    </div>
  );
}
