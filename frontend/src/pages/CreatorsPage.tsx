import { useState } from "react";
import { Link } from "react-router";
import { short } from "../components/ConnectButton";
import { useCreators } from "../hooks/queries";
import { eth } from "../lib/format";

export function CreatorsPage() {
  const [search, setSearch] = useState("");
  const { data, isPending, error } = useCreators(search.trim() || undefined);
  return (
    <section>
      <div className="row">
        <h1>Creators</h1>
        <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name…" />
      </div>
      <p className="muted">
        Tip your favourite creators in ETH. Want to receive tips? Connect your wallet and register on <Link to="/me">My dashboard</Link>.
      </p>
      {isPending && <p className="muted">Loading…</p>}
      {error && <p className="error">{error.message}</p>}
      {data?.length === 0 && <p className="muted">No creators yet.</p>}
      <div className="cards">
        {data?.map((c) => (
          <Link key={c.address} to={`/creators/${c.address}`} className="card creator-card">
            <div className="row">
              <h3>{c.name}</h3>
              {!c.confirmed && <span className="badge">pending</span>}
            </div>
            <p className="muted">{short(c.address)}</p>
            <p>
              <b>{eth(c.receivedWei)}</b> <span className="muted">from {c.tipCount} tips</span>
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
