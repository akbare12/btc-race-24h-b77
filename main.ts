import { runBars } from './vendor/makefun-bars.ts';
// Vol-Scaled True-Anchor Washout Sniper V65 — BTC race 24h (btc-race-24h-20261130-0200): one washout, three staged chunks, latch arming, client_id fill matching.
// Design note: the staged entry never sends more than one chunk per bar, and a holding branch that does not exit always falls through to staging.
const KV = 3.9, OFF = 82, TP = 255, SL = 155, CH = 298_000_000n, TR_A = 130, TR_G = 80, TW = 8, RB = 20, COOL = 120, LO = 60, HI = 1350, STG = 3;
let SYM = ''; const hist: number[] = []; let open0 = 0, armed = false, trough = 0, troughN = -1, shots = 0, entering = false, stageSent = 0, stageFilled = 0, stageBar = -1, lastShot = -1e9, peak = 0, fills = 0;
const sma = (n: number) => { const a = hist.slice(-n); return a.reduce((x, y) => x + y, 0) / a.length; };
const mx = (n: number) => Math.max(...hist.slice(-n));
const ret = (a: number, b: number) => ((a - b) / b) * 10000;
const rms = () => { const r: number[] = []; for (let k = 1; k < hist.length && r.length < 120; k++) r.push(Math.abs(ret(hist[hist.length - k], hist[hist.length - k - 1]))); return Math.sqrt(r.reduce((x, y) => x + y * y, 0) / Math.max(1, r.length)) * Math.sqrt(60); };
const buy = (st: number, i: number) => ({ side: 'buy' as const, symbol: SYM, notional_quote_units: CH, max_slippage_bps: 30, client_id: `s${shots}b${st}i${i}` });
await runBars({
  onHello(s) { SYM = s.hello.symbols[0].symbol; },
  onBatch(s, b) {
    const cN = Number(s.close(SYM) ?? 0n); if (!cN) return [];
    if (!open0) open0 = Number(b.bars[0]?.o ?? cN);
    hist.push(cN); const n = hist.length - 1, i = n - s.warmupBars;
    for (const f of b.fills) { if (f.status !== 'filled') continue; fills++; if (f.side === 'sell') { entering = false; stageSent = 0; stageFilled = 0; armed = false; lastShot = i; peak = 0; } else if (f.client_id[0] === 's') { const m = /b(\d)/.exec(f.client_id); if (m) stageFilled = Math.max(stageFilled, +m[1]); } }
    if (s.warmingUp) return [];
    const held = s.positions.get(SYM), qty = held?.qty ?? 0n;
    if (qty > 0n) { const val = s.value(SYM, qty), cost = held!.cost, g = Number((val - cost) * 10000n / cost); peak = Math.max(peak, g);
      if (g <= -SL || g >= TP || (peak >= TR_A && g <= peak - TR_G)) return [{ side: 'sell' as const, symbol: SYM, qty, max_slippage_bps: 100, client_id: `x${i}` }];
    }
    const vol = rms(), dyn = Math.max(130, KV * vol), drop = (1 - cN / mx(480)) * 10000, anch = Math.min(open0, sma(360));
    if (!armed && i >= LO && i <= HI && drop >= dyn && cN <= anch * (1 - OFF / 10000)) { armed = true; trough = cN; troughN = n; }
    if (armed && cN < trough) { trough = cN; troughN = n; }
    if (stageSent > 0 && stageSent <= STG) {
      if (stageFilled >= stageSent && stageSent < STG) { if (s.cash >= CH) { stageSent++; stageBar = i; return [buy(stageSent, i)]; } }
      else if (stageFilled < stageSent) { if (i - stageBar > 10) { entering = false; stageSent = 0; stageFilled = 0; lastShot = i; } else if (i > stageBar) { if (s.cash >= CH) { stageBar = i; return [buy(stageSent, i)]; } } }
    }
    if (!entering && qty === 0n && shots < 2 && armed && i >= LO && i <= HI && i - lastShot >= COOL && n - troughN >= TW && ret(cN, trough) >= RB && n >= 30 && ret(cN, hist[n - 5]) > 0 && ret(cN, hist[n - 30]) >= -40) {
      if (s.cash >= CH) { entering = true; shots++; stageSent = 1; stageFilled = 0; stageBar = i; return [buy(1, i)]; }
    }
    if (i === 1436 && fills === 0 && !entering && qty === 0n && s.cash >= 2_000_000n) return [{ side: 'buy' as const, symbol: SYM, notional_quote_units: 1_500_000n, max_slippage_bps: 30, client_id: 'm1436' }];
    return [];
  },
});
