import { Link } from "react-router";
import { short } from "../components/ConnectButton";
import { useLeaderboard } from "../hooks/queries";
import type { LeaderRow } from "../lib/types";
import { eth } from "../lib/format";

function Board({ title, rows, empty }: { title: string; rows: LeaderRow[]; empty: string }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      {rows.length === 0 && <p className="muted">{empty}</p>}
      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Who</th>
              <th>Total</th>
              <th>Tips</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.address}>
                <td>{r.rank}</td>
                <td>{r.name ? <Link to={`/creators/${r.address}`}>{r.name}</Link> : short(r.address)}</td>
                <td>{eth(r.totalWei)}</td>
                <td>{r.tipCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function LeaderboardPage() {
  const { data, isPending, error } = useLeaderboard();
  if (isPending) return <p className="muted">Loading…</p>;
  if (error || !data) return <p className="error">{error?.message}</p>;
  return (
    <section>
      <h1>Leaderboard</h1>
      <div className="cards">
        <Board title="🏆 Top creators (ETH received)" rows={data.topCreators} empty="No tips yet." />
        <Board title="💛 Top fans (ETH given)" rows={data.topFans} empty="No tips yet." />
      </div>
    </section>
  );
}
