import { parseEther } from "ethers";
import { useState } from "react";
import { useParams } from "react-router";
import { short } from "../components/ConnectButton";
import { TxStatus } from "../components/TxStatus";
import { EXPLORER } from "../config";
import { useCreator, useTips } from "../hooks/queries";
import { useTransaction } from "../hooks/useTransaction";
import { appContract } from "../lib/contract";
import { eth, when } from "../lib/format";
import { useWallet } from "../wallet/WalletProvider";

export function CreatorPage() {
  const address = useParams().address?.toLowerCase();
  const { account, chainOk, getSigner } = useWallet();
  const { data: c, isPending, error } = useCreator(address);
  const { data: tips } = useTips(address);
  const tx = useTransaction();
  const [amount, setAmount] = useState("0.001");
  const [message, setMessage] = useState("");
  const [bad, alertBad] = useState<string>();

  if (isPending) return <p className="muted">Loading…</p>;
  if (error || !c) return <p className="error">{error?.message ?? "Not found"}</p>;

  const busy = tx.state.kind === "wallet" || tx.state.kind === "pending";
  const isMe = account === c.address;

  const sendTip = async () => {
    let value: bigint;
    try {
      value = parseEther(amount.trim() || "0");
    } catch {
      tx.reset();
      alertBad("Enter a valid ETH amount, e.g. 0.001");
      return;
    }
    const ok = await tx.run(async () => appContract(await getSigner()).getFunction("tip")(c.address, message, { value }));
    if (ok) setMessage("");
  };
  return (
    <section>
      <h1>{c.name}</h1>
      <p className="muted">
        {short(c.address)} · creator since {when(c.registeredAt)}
      </p>
      <div className="stats">
        <div className="card stat">
          <span className="muted">Received</span>
          <b>{eth(c.receivedWei)}</b>
        </div>
        <div className="card stat">
          <span className="muted">Tips</span>
          <b>{c.tipCount}</b>
        </div>
        <div className="card stat">
          <span className="muted">Fans</span>
          <b>{c.uniqueFans}</b>
        </div>
      </div>

      <div className="card narrow">
        <h2>Send a tip</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            alertBad(undefined);
            void sendTip();
          }}
        >
          <label>
            Amount (ETH)
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
          </label>
          <label>
            Message (optional, max 140)
            <input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={140} placeholder="Thanks for the great content!" />
          </label>
          <button disabled={!account || !chainOk || busy || isMe}>Send tip</button>
        </form>
        {bad && <p className="error">{bad}</p>}
        <TxStatus state={tx.state} />
        {!account && <p className="muted">Connect your wallet to send a tip.</p>}
        {isMe && <p className="muted">This is you. You can't tip yourself.</p>}
      </div>

      <div className="card">
        <h2>Tips</h2>
        {tips?.length === 0 && <p className="muted">No tips yet. Be the first!</p>}
        {!!tips?.length && (
          <table>
            <thead>
              <tr>
                <th>Fan</th>
                <th>Amount</th>
                <th>Message</th>
                <th>When</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {tips.map((t) => (
                <tr key={t.txHash}>
                  <td>{short(t.fan)}</td>
                  <td>{eth(t.amountWei)}</td>
                  <td>{t.message || <span className="muted">—</span>}</td>
                  <td>
                    <a href={`${EXPLORER}/tx/${t.txHash}`} target="_blank" rel="noreferrer">
                      {when(t.tippedAt)}
                    </a>
                  </td>
                  <td>{t.confirmed ? "✔ final" : "⏳ pending"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
