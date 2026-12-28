function scorePortfolio(rows) {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 10000) {
    throw new Error("Supply 1 to 10,000 comparisons.");
  }
  const seen = new Set();
  const round = value => Math.round(value * 100) / 100;
  return rows.map((row, index) => {
    const fail = why => { throw new Error("Row " + (index + 2) + " " + why); };
    if (!row || typeof row !== 'object' || Array.isArray(row)) fail("must be an object.");
    function field(key) {
      const x = row[key];
      if (typeof x !== 'string' && typeof x !== 'number') fail("needs " + key + ".");
      const v = String(x).trim();
      if (!v || v.length > 120 || /[\u0000-\u001f\u007f]/.test(v) || /^[=+\-@＝＋－＠]/.test(v)) fail("has invalid " + key + ".");
      return v;
    }
    const app = field('app'), store = field('store'), market = field('market');
    const previous = field('previous'), current = field('current');
    if (previous === current) fail("needs two different versions.");
    const group = JSON.stringify([app,store,market].map(s => s.toLowerCase()));
    if (seen.has(group)) fail("repeats an app, store and market. Keep one release pair per group.");
    seen.add(group);
    function count(key) {
      const v = field(key);
      if (!/^\d{1,9}$/.test(v)) fail("needs a whole number for " + key + ".");
      return Number(v);
    }
    const oldLow = count('oldLow'), oldTotal = count('oldTotal');
    const newLow = count('newLow'), newTotal = count('newTotal');
    if (!oldTotal || !newTotal || oldLow > oldTotal || newLow > newTotal) fail("has inconsistent review counts.");
    const a = 100 * oldLow / oldTotal, b = 100 * newLow / newTotal;
    const change = round(b - a);
    const action = Math.min(oldTotal,newTotal) < 30 ? 'Small sample' : change > 0 ? 'Investigate' : change < 0 ? 'Improved' : 'Stable';
    return {app,store,market,previous,current,oldLow,oldTotal,newLow,newTotal,oldPct:round(a),newPct:round(b),change,action};
  }).sort((a,b) => Number(a.action==='Small sample')-Number(b.action==='Small sample') || b.change-a.change || b.newTotal-a.newTotal);
}

/**
 * Sort app release comparisons by change in the share of 1-2 star reviews.
 * Include the header row and format the version columns as plain text.
 * @param {Array<Array<*>>} data Table including headers.
 * @return {Array<Array<*>>} Review counts, percentages and triage order.
 * @customfunction
 */
function RELEASEDELTA(data) {
  if (!Array.isArray(data) || !Array.isArray(data[0]) || data.length < 2) throw new Error("Include the header and at least one row.");
  const headers = data[0].map(x => String(x).trim());
  if (new Set(headers).size !== headers.length) throw new Error("Headers must be unique.");
  const rows = data.slice(1).filter(row => row.some(x => x !== '')).map(row => Object.fromEntries(headers.map((k,i)=>[k,row[i]])));
  const results = scorePortfolio(rows);
  const keys = Object.keys(results[0]);
  return [keys].concat(results.map(r=>keys.map(k=>r[k])));
}
