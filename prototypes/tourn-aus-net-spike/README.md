<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# TOUR'N AUS net spike: one 1500-player lobby on the whole of Australia

A throwaway spike, not game code. Nothing in `prototypes/tourn-aus/` imports it.

## Hypothesis

One Node process can hold a single 1500-player lobby on a whole-of-Australia map at 20 snapshots a
second if each player is sent only the players near them (interest management) as small binary
deltas. Movement stays simulated in the browser (Jolt), and the server checks it within a tolerance band.

## How to run

Node 20 or newer. From this folder:

```bash
npm install
```

```bash
npm test
```

```bash
node tools/loadtest.js --bots=1500 --workers=3 --warmup=20 --measure=90 --label=australia-1500
```

The load test starts the server on 127.0.0.1 and three bot worker processes on the same machine, then
writes `results/<label>.json` and `results/<label>.server.log`. Add `--prof=1` to also write a V8 CPU
profile, which `node tools/profsummary.js results/prof/<label>.cpuprofile` summarises. Every sync
setting is in `config.json`.

## What is in it

- `lib/protocol.js`: the versioned binary wire protocol (HELLO, WELCOME, STATE, snapshots and acks).
- `lib/server.js`: one lobby with a 20 Hz tick, reconnect tokens with a 30 s grace period, rate limits and kicks.
- `lib/interest.js` and `lib/replication.js`: a 500 m spatial hash. Players within 300 m are sent every
  snapshot, players within 2 km every 4th, and nobody further away. Each snapshot is a delta against the
  last one the client acked, within a 1400-byte budget.
- `lib/validate.js`: server-side movement checks (speed bucket, teleport, rise rate, world bounds, message flood).
- `lib/geo.js`: Australia in metres (Lambert conformal conic, parallels 18S and 36S, origin 27S 134E).
- `lib/bots.js` and `lib/botsim.js`: bots that drive the real-place road network, follow in convoys, camp
  (some 380 at one camp), reconnect, and cheat (speed, teleport, flood) to test the checks.
- `tests/`: 12 tests (protocol round trips, deltas, interest, validation, projection, and no false
  positives for honest bots).

## Status

Concluded for now (2026-12-18). Not wired into the game.

## Findings

Three runs of 1500 bots on this cloud container: 4 vCPU Xeon at 2.1 GHz, Node 22, server and bots on the
same machine over loopback.

| Run | Tick p50 / p99 (target 50 ms) | Server CPU (one core) p50 / p99 | Missed ticks | Egress (app) | RSS |
|---|---|---|---|---|---|
| australia-1500 (90 s) | 25.7 / 45.5 ms | 80 / 91 % | 0 | 5.9 MB/s | 262 MB |
| australia-1500-run2 (90 s) | 25.9 / 40.2 ms | 84 / 94 % | 0 | 5.8 MB/s | 264 MB |
| australia-1500-profiled (60 s, profiler on) | 28.5 / 47.6 ms | 90 / 107 % | 0 | 6.2 MB/s | 268 MB |

- Every run held the 20 Hz tick with no missed ticks, but the server's one core sat at 80 to 94 %.
  There is little headroom: a real lobby needs the work split up (for example, regions on their own
  processes, or replication on worker threads) before it goes past about 1500.
- Bandwidth per player follows the crowd: a lone driver gets about 160 B/s, a convoy member about 1.6 KB/s,
  and a player at the 380-strong camp about 16 to 19 KB/s. Estimated wire egress is about 6.8 MB/s
  (7.1 MB/s with TLS), roughly 55 Mbit/s for the lobby.
- The checks caught every cheat bot (flood kicks, speed and teleport violations) and flagged no honest
  bot in any run. Every reconnect (26, 25 and 16 in the three runs) restored the player within the grace
  period, and the bots decoded every snapshot without an error.

## Limits

- Loopback only: no real latency, loss or jitter, and the bots shared the server's 4 CPUs. This is not
  evidence of how play feels over a real network.
- The bots fake motion along the roads; no physics or browser client ran.
- No persistence, accounts, database or TLS. Netlify, where the game is shared now, cannot host
  WebSocket servers, so a real lobby needs a separate host.
