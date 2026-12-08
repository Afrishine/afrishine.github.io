// Afrishine Security Solutions - plan maths (pure functions, no I/O). Unit-tested in test/sec-plan.test.js
// All money is whole RWF. All PV are whole numbers.
const DEFAULTS = {
  pvValue: 10000,            // 1 PV = 10,000 RWF
  profitPerPv: 60000,        // a product earns 1 PV for every 60,000 RWF of profit (PV = (price - cost) / profitPerPv)
  refPct: [100, 50, 20],     // referral, level 1 / 2 / 3, as percent of the PV VALUE of the order (1 PV = 10,000 -> 10,000 / 5,000 / 2,000)
  matchPct: 50,              // binary matching, percent of the PV value of matched PV (1 matched PV = 5,000 RWF)
  dailyCap: 50000,           // max matching bonus per member per day in RWF (0 = no cap); the unpaid PV carries forward
  refBudgetPct: 30,          // company safety: all referral commission ever paid <= 30% of the profit of confirmed orders
  matchBudgetPct: 10,        // company safety: all matching bonus ever paid <= 10% of the profit of confirmed orders
  minWithdraw: 5000,
  // category -> [[minimum price, PV], ...]; the highest tier whose minimum price the product reaches wins
  tiers: {
    cctv: [[80000, 1], [150000, 2], [350000, 5]],
    phone: [[80000, 1], [150000, 2], [350000, 5]],
    tv: [[120000, 1], [200000, 2]],
    computer: [[150000, 2], [300000, 5]]
  }
};
function mergeConfig(c) {
  c = c || {};
  let tiers = DEFAULTS.tiers;
  if (c.tiers) { try { tiers = typeof c.tiers === 'string' ? JSON.parse(c.tiers) : c.tiers; } catch (e) { tiers = DEFAULTS.tiers; } }
  const n = (v, d) => (v === undefined || v === null || v === '' || isNaN(Number(v))) ? d : Number(v);
  return {
    pvValue: n(c.pvValue, DEFAULTS.pvValue),
    profitPerPv: Math.max(1, n(c.profitPerPv, DEFAULTS.profitPerPv)),
    // NEW keys (pvRef1..3, pvMatch, memberDailyCap) so the old percent-of-price values saved in Settings can never be misread
    refPct: [n(c.pvRef1, DEFAULTS.refPct[0]), n(c.pvRef2, DEFAULTS.refPct[1]), n(c.pvRef3, DEFAULTS.refPct[2])],
    matchPct: n(c.pvMatch, DEFAULTS.matchPct),
    dailyCap: n(c.memberDailyCap, DEFAULTS.dailyCap),
    refBudgetPct: n(c.refBudgetPct, DEFAULTS.refBudgetPct),
    matchBudgetPct: n(c.matchBudgetPct, DEFAULTS.matchBudgetPct),
    minWithdraw: n(c.minWithdraw, DEFAULTS.minWithdraw),
    tiers: tiers
  };
}
function pvFor(price, category, tiers) {
  const list = (tiers && tiers[category]) || [];
  let pv = 0;
  for (const t of list) if (price >= t[0] && t[1] > pv) pv = t[1];
  return pv;
}
const round2 = (x) => Math.floor(Number(x) * 100 + 1e-7) / 100;   // PV can have two decimals (0.5, 0.25 ...)
// PV of a product from its profit: (price - cost) / profitPerPv
function pvFromProfit(price, cost, profitPerPv) { const pr = price - cost; return pr > 0 ? round2(pr / profitPerPv) : 0; }
// Referral commission per level, from the PV of the confirmed order (levels 1-3 = 100% / 50% / 20% of the PV value)
function referralAmounts(pv, pvValue, refPct) { return refPct.map((p) => Math.floor(pv * pvValue * p / 100)); }
// Scale a list of amounts down so that their sum never exceeds `allowance` (company safety)
function scaleToAllowance(amounts, allowance) {
  const sum = amounts.reduce((a, b) => a + b, 0), room = Math.max(0, Math.floor(allowance));
  if (sum <= room) return { amounts, factor: 1 };
  const f = sum > 0 ? room / sum : 0;
  return { amounts: amounts.map((a) => Math.floor(a * f)), factor: f };
}
// Binary matching: the weaker leg is used up, the rest stays on the stronger leg (carry-forward).
// The daily cap limits the bonus; the PV that the cap leaves unpaid also carries forward.
function matching(leftBal, rightBal, cfg) {
  let matched = round2(Math.max(0, Math.min(leftBal, rightBal)));
  const perPv = cfg.pvValue * cfg.matchPct / 100;
  let bonus = Math.floor(matched * perPv), capped = false;
  if (cfg.dailyCap > 0 && bonus > cfg.dailyCap) { matched = round2(cfg.dailyCap / perPv); bonus = Math.floor(matched * perPv); capped = true; }
  return { matched, bonus, capped, leftAfter: round2(leftBal - matched), rightAfter: round2(rightBal - matched) };
}
module.exports = { DEFAULTS, mergeConfig, pvFor, pvFromProfit, round2, referralAmounts, scaleToAllowance, matching };
