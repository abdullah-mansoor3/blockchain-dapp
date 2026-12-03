import { useState } from "react";
import { Link } from "react-router";
import { TxStatus } from "../components/TxStatus";
import { EXPLORER } from "../config";
import { useCreator, useSentTips } from "../hooks/queries";
import { useTransaction } from "../hooks/useTransaction";
import { appContract } from "../lib/contract";
import { eth, when } from "../lib/format";
import { useWallet } from "../wallet/WalletProvider";

export function DashboardPage() {
  const { account, chainOk, getSigner } = useWallet();
  const { data: me, isPending } = useCreator(account);
  const { data: sent } = useSentTips(account);
  const registerTx = useTransaction();
  const withdrawTx = useTransaction();
  const renameTx = useTransaction();
  const [name, setName] = useState("");
  const [newName, setNewName] = useState("");

  if (!account) return <p className="muted">Connect your wallet to see your dashboard.</p>;
  if (isPending) return <p className="muted">Loading…</p>;

  const ready = chainOk;
  const busy = (t: ReturnType<typeof useTransaction>) => t.state.kind === "wallet" || t.state.kind === "pending";
  const contract = async () => appContract(await getSigner());

  return (
    <section>
      <h1>My dashboard</h1>

      {!me ? (
        <div className="card narrow">
          <h2>Become a creator</h2>
          <p className="muted">Register a display name so fans can find you and send you tips.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void registerTx.run(async () => (await contract()).getFunction("register")(name.trim()));
            }}
          >
            <label>
              Display name (1–32 characters)
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} placeholder="e.g. Abdullah" />
            </label>
            <button disabled={!ready || busy(registerTx)}>Register</button>
          </form>
          <TxStatus state={registerTx.state} />
          {registerTx.state.kind === "confirmed" && <p className="muted">Waiting for the backend to index your registration…</p>}
        </div>
      ) : (
        <>
          <p className="muted">
            Registered as <Link to={`/creators/${me.address}`}>{me.name}</Link>
          </p>
          <div className="stats">
            <div className="card stat">
              <span className="muted">Available to withdraw</span>
              <b>{eth(me.balanceWei)}</b>
            </div>
            <div className="card stat">
              <span className="muted">Total received</span>
              <b>{eth(me.receivedWei)}</b>
            </div>
            <div className="card stat">
              <span className="muted">Withdrawn</span>
              <b>{eth(me.withdrawnWei)}</b>
            </div>
          </div>
          <div className="cards">
            <div className="card">
              <h2>Withdraw</h2>
              <p className="muted">Send your whole balance to your wallet.</p>
              <button disabled={!ready || busy(withdrawTx)} onClick={() => void withdrawTx.run(async () => (await contract()).getFunction("withdraw")())}>
                Withdraw {eth(me.balanceWei)}
              </button>
              <TxStatus state={withdrawTx.state} />
            </div>
            <div className="card">
              <h2>Change name</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void renameTx.run(async () => (await contract()).getFunction("rename")(newName.trim()));
                }}
              >
                <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={32} placeholder={me.name} />
                <button disabled={!ready || busy(renameTx)}>Rename</button>
              </form>
              <TxStatus state={renameTx.state} />
            </div>
          </div>
          {me.withdrawals.length > 0 && (
            <div className="card">
              <h2>Withdrawals</h2>
              <ul className="list">
                {me.withdrawals.map((w) => (
                  <li key={w.txHash}>
                    {eth(w.amountWei)} ·{" "}
                    <a href={`${EXPLORER}/tx/${w.txHash}`} target="_blank" rel="noreferrer">
                      {when(w.withdrawnAt)}
                    </a>{" "}
                    <span className="muted">{w.confirmed ? "final" : "pending"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <div className="card">
        <h2>Tips I sent</h2>
        {sent?.length === 0 && <p className="muted">You haven't sent any tips yet.</p>}
        <ul className="list">
          {sent?.map((t) => (
            <li key={t.txHash}>
              <b>{eth(t.amountWei)}</b> to <Link to={`/creators/${t.creator}`}>{t.creatorName}</Link>
              {t.message && <> — “{t.message}”</>} ·{" "}
              <a href={`${EXPLORER}/tx/${t.txHash}`} target="_blank" rel="noreferrer">
                tx ↗
              </a>{" "}
              <span className="muted">{t.confirmed ? "final" : "pending"}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
