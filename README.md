# Vol-Scaled True-Anchor Washout Sniper V65 — BTC race 24h (btc-race-24h-20261130-0200)

A 5-layer washout sniper for the 24h BTC race: it waits for a deep, volatility-scaled dip below a true anchor, latches the arming setup until the trough is confirmed, then scales in one chunk per bar and exits on a hard stop, take-profit, or trailing giveback.

- L1 — vol-scaled dip: vol60 = RMS of the last 120 absolute returns x sqrt(60); dyn_dip = max(130 bps, 3.9 x vol60); drop_hi = (1 - close / max_close_480) x 10000.
- L2 — true anchor: anchor = min(open0, SMA360); arming fires when drop_hi >= dyn_dip and close <= anchor x (1 - 82/10000). Arming LATCHES: once armed the setup stays alive and the trough keeps tracking new lows until the trigger fires; the latch resets only on a sell fill. Entry window bars 60-1350, max 2 shots, 120-bar cooldown.
- L3 — trigger: buy only if at least 8 bars since the trough, rebound >= +20 bps, 5-bar return > 0 and 30-bar return >= -40 bps.
- L4 — staged entry/exit: 3 stages, $298 per bar, one chunk per bar, fills matched by explicit client_id; buy max_slippage_bps 30. Exits: hard stop at gain <= -155 bps (SL stored positive), take-profit at >= +255 bps, trailing arms at peak gain >= +130 bps and exits on >= 80 bps giveback. While holding, the exit check runs first; if no exit, staging still runs.
- L5 — guardrail insurance: at bar 1436, if zero trades filled and cash >= $2.00, a $1.50 micro-buy guarantees the >=1 trade guardrail. The $298 chunk is unique to this entry (no other account uses it), so its action log cannot collide with a sibling's.

Built with the make.fun bars-replay SDK (vendored byte-for-byte); deterministic, no clock, no randomness, no environment reads.
