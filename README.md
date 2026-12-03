# 🫙 Tip Jar DApp

A small decentralized tip jar for creators. A creator (a student who shares notes, a YouTuber, an artist) registers a display name with their
wallet. Fans send them ETH tips with a short message. The creator withdraws whenever they like. Every tip is public and verifiable on the
blockchain, no platform takes a cut, and nobody but the creator can move the creator's money.
A **leaderboard** (stretch feature) ranks the top creators and the most generous fans.

Built with **Hardhat** (contract on Ethereum **Sepolia**), **Express + PostgreSQL** (event indexer and API) and **React** (UI with MetaMask), all in TypeScript.
Started from the course starter [TahaNaqv/blockchain-dapp-lab](https://github.com/TahaNaqv/blockchain-dapp-lab).

## Team
| Name | Roll no | Main part (contract / backend / frontend) |
|---|---|---|
| Abdullah bin Mansoor | 23I-0131 | Contract, backend, frontend (shared) |
| Abuzar Mehdi | 23I-0125 | Contract, backend, frontend (shared) |

## Architecture
Contract → events → backend (Express + PostgreSQL) → API → React.

```mermaid
flowchart LR
    U([User]) --> FE["React frontend"]
    FE -- "HTTP: all reads" --> BE["Express API + indexer"]
    BE <--> DB[("PostgreSQL")]
    FE -- "MetaMask signs writes" --> SC["TipJar contract (Sepolia)"]
    SC -- "events" --> AL["Alchemy webhook"]
    AL -- "POST /webhooks/alchemy (via ngrok)" --> BE
    BE -- "eth_getLogs every 15 s (reconciler)" --> SC
```

- **Writes:** the user clicks a button → MetaMask signs the transaction → the contract changes state and emits an event.
- **Reads:** the frontend never reads the chain for data. The backend learns everything from events and the UI reads the backend.
- **Two ways events reach the backend:** the Alchemy webhook pushes them within seconds (shown as *pending*); the reconciler re-reads the
  chain with `eth_getLogs`, fills any gaps, and marks events *final* after 6 confirmations (it also removes events dropped by a reorg).
- **Duplicates are harmless:** each event is stored once under the key `txHash:logIndex`, and every table write is an upsert.

## Smart contract
- **Sepolia address:** [`0xa138715FfF4a4A5B4788Fbcb9BE1292711dC4CD4`](https://sepolia.etherscan.io/address/0xa138715FfF4a4A5B4788Fbcb9BE1292711dC4CD4)
- Source: [`contracts/contracts/TipJar.sol`](contracts/contracts/TipJar.sol), deployed with Hardhat Ignition ([`ignition/modules/TipJar.ts`](contracts/ignition/modules/TipJar.ts)).

| Function | Who can call it | What it does | Event |
|---|---|---|---|
| `register(name)` | anyone, once | Registers the caller as a creator | `CreatorRegistered(creator, name)` |
| `rename(name)` | registered creators | Changes the display name | `CreatorRenamed(creator, name)` |
| `tip(creator, message)` *payable* | anyone except the creator | Adds `msg.value` to the creator's balance | `Tipped(creator, fan, amount, message)` |
| `withdraw()` | registered creators | Sends the creator's whole balance to them (Checks → Effects → Interactions: balance set to 0 **before** sending) | `Withdrawn(creator, amount)` |
| `creators(address)` *view* | anyone | Name, balance, registered flag | |

**Custom errors:** `AlreadyRegistered`, `NotRegistered`, `InvalidName` (1–32 bytes), `MessageTooLong` (max 140 bytes), `ZeroTip`,
`CannotTipYourself`, `NothingToWithdraw`, `TransferFailed`.

**Tests:** 12 tests in [`contracts/test/TipJar.ts`](contracts/test/TipJar.ts), covering every function and event and 7 revert cases.

## API
Base URL `http://localhost:4000`. All amounts are in wei, as strings (uint256 doesn't fit in a JS number).

| Method & path | Returns |
|---|---|
| `GET /api/creators?search=` | All creators: name, tip count, total received, pending/final |
| `GET /api/creators/:address` | One creator: received, withdrawn, **balance**, unique fans, withdrawals |
| `GET /api/creators/:address/tips` | Tips to this creator, newest first, with message and pending/final status |
| `GET /api/fans/:address/tips` | Tips this wallet has sent ("My dashboard") |
| `GET /api/leaderboard?limit=10` | Top creators by ETH received and top fans by ETH given (stretch feature) |
| `GET /api/stats` | Totals (creators, tips, fans, ETH tipped) and indexer sync status |
| `POST /webhooks/alchemy` | Alchemy webhook receiver (HMAC signature checked, duplicate deliveries ignored) |
| `GET /health`, `GET /ready` | Liveness / readiness (database + RPC reachable) |

Database tables (Prisma, [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma)): `ChainEvent` (every raw event) → projected into
`Creator`, `CreatorRename`, `Tip`, `Withdrawal`. Each row references the event that created it with `onDelete: Cascade`, so a reorged event
removes everything derived from it. Event decoding: [`backend/src/indexer/decode.ts`](backend/src/indexer/decode.ts); storing: `project()` in
[`backend/src/indexer/ingest.ts`](backend/src/indexer/ingest.ts).

## Run it locally
Prerequisites: Node.js 22+ (24 recommended), Docker (or a free Neon PostgreSQL URL), MetaMask.

**Against the deployed Sepolia contract** (this repo is already exported for it):
1. `npm install`
2. `npm run db:up`: PostgreSQL in Docker
3. `cp backend/.env.example backend/.env`, then set `RPC_URL` to your Alchemy Sepolia URL. For instant updates, also set
   `ALCHEMY_WEBHOOK_SIGNING_KEY` and `ALCHEMY_WEBHOOK_ID` from your Alchemy Custom Webhook (step 5).
4. `npm run db:migrate`: creates the tables
5. *(webhook, optional)* `ngrok http 4000`, then create an Alchemy **Custom Webhook** on ETH Sepolia with URL `https://<your-ngrok-domain>/webhooks/alchemy`
   and the GraphQL query printed by `npm run webhook:query`. Without it, the reconciler still indexes everything (about 15 s plus 6 blocks later).
6. `npm run backend` (terminal 1) → http://localhost:4000/api/creators
7. `npm run frontend` (terminal 2) → http://localhost:5173, connect MetaMask on **Sepolia**

**Fully local (no faucet, no Alchemy):**
1. `npm run chain` (terminal 1): local blockchain
2. `npm run deploy:local && npm run export:local`
3. In `backend/.env`: `RPC_URL="http://127.0.0.1:8545"`, `CONFIRMATIONS=0`, `LOG_CHUNK_BLOCKS=1000`
4. `npm run db:migrate`, `npm run backend`, `npm run frontend`. In MetaMask, import one of the test keys printed by `npm run chain`.

**Deploy your own copy to Sepolia:** `cd contracts && npx hardhat keystore set SEPOLIA_RPC_URL && npx hardhat keystore set SEPOLIA_PRIVATE_KEY`,
then `npm run deploy:sepolia && npm run export`.

**Tests:** `npm test` (contracts 12 + backend 12 + frontend 3) · `npm run typecheck` · `npm run build`. The same checks run on GitHub Actions for every push.

## Screenshots
| | |
|---|---|
| Tests passing (12 contract + 12 backend) | ![Tests](docs/screenshots/tests.png) |
| Creator dashboard: balance, withdraw (readable error), rename | ![Dashboard](docs/screenshots/dashboard.png) |
| Creator page: sending a tip | ![Tip](docs/screenshots/tip.png) |
| Fan view: sent tips, pending → final | ![Fan](docs/screenshots/fan.png) |

## Demo video
[docs/demo.mp4](docs/demo.mp4) (4:42): tests → app on Sepolia (rename, tip, withdraw, errors, leaderboard, API) → contract on Etherscan.

## What I learned / what was hard
- **The backend only knows what events tell it.** The dashboard needs a creator's balance, so the backend has to see both `Tipped` *and*
  `Withdrawn`. Designing the events first (on paper) made the database and API straightforward.
- **Events can arrive twice, late, or out of order.** A webhook can be retried and a tip can arrive before the registration it belongs to.
  Upserts keyed by `txHash:logIndex` make duplicates harmless, and "deferred" events are repaired by the reconciler.
- **Money is never a JS `number`.** Wei amounts are `uint256`, so they are stored as strings and summed with `BigInt`.
- **Checks → Effects → Interactions.** `withdraw()` sets the balance to 0 before sending ETH, so a re-entrant call finds nothing to withdraw.
- **Why the user signs, not the server:** if the backend held a key and sent tips, it could spend or fake anyone's tips, and the chain would
  prove nothing about who actually paid.
- Hard part: setting up Sepolia (faucet ETH, Alchemy, ngrok and the webhook signing key) took longer than writing the contract.
