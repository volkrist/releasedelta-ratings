// Offline adapter for the public example at https://review.expert/integrations/webhooks
// Use Node.js 20+. No dependencies, network, storage, or credentials.
// Run "node review-events.mjs" for a synthetic example. Import compareEvents
// for already verified events from a single reporting window. Use ALL ratings.
// A live receiver must verify events before storage and handle retries across runs.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const valid = s => typeof s === 'string' && s.trim() === s && s.length > 0 &&
  s.length <= 120 && !/[\x00-\x1f\x7f]/.test(s) && !/^[=+@-]/.test(s);

export function compareEvents(events, {app, store, previous, current}) {
  if (!Array.isArray(events) || ![app, store, previous, current].every(valid) ||
      previous === current) throw new Error('Choose one app, one store and two distinct versions.');
  const skipped = {test:0, invalid:0, other:0, unknown:0, duplicate:0};
  const deliveries = new Map(), reviews = new Map(), markets = new Map();
  for (const e of events) {
    if (e?.test === true) { skipped.test++; continue; }
    const p = e?.property, r = e?.review;
    if (e?.test !== false || !valid(p?.external_id) || !valid(p?.type) ||
        !valid(e.delivery_id) || !valid(r?.id) || !Number.isInteger(r.rating) ||
        r.rating < 1 || r.rating > 5) { skipped.invalid++; continue; }
    if (p.external_id !== app || p.type !== store) { skipped.other++; continue; }
    const country = typeof r.country === 'string' ? r.country.toUpperCase() : '';
    const v = r.app_version;
    if (!/^[A-Z]{2,3}$/.test(country ?? '') || !valid(v)) { skipped.unknown++; continue; }
    if (v !== previous && v !== current) { skipped.other++; continue; }

    // Reject changing data rather than guessing which edit was most recent.
    const key = JSON.stringify([r.id, country, v, r.rating]);
    const d = deliveries.get(e.delivery_id), old = reviews.get(r.id);
    if ((d && d !== key) || (old && old !== key))
      throw new Error('Conflicting delivery or edited review. Reconcile before comparison.');
    deliveries.set(e.delivery_id, key);
    if (old) { skipped.duplicate++; continue; }
    reviews.set(r.id, key);
    if (!markets.has(country)) markets.set(country, {
      app, store, market:country, previous, current, oldLow:0, oldTotal:0, newLow:0, newTotal:0
    });
    const row = markets.get(country);
    const prefix = v === previous ? 'old' : 'new';
    row[prefix+'Total']++;
    if (r.rating <= 2) row[prefix+'Low']++;
  }
  const rows = [], incompleteMarkets = [];
  for (const row of markets.values()) {
    if (row.oldTotal && row.newTotal) rows.push(row);
    else incompleteMarkets.push(row.market);
  }
  return {rows, incompleteMarkets, skipped};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pair = {app:'org.example.books',store:'google-play',previous:'1.0',current:'1.1'};
  function example(id, version, rating, country='US') {
    return {delivery_id:'delivery-'+id, test:false,
      property:{external_id:pair.app, type:pair.store},
      review:{id:String(id), app_version:version, rating, country}};
  }
  const events = Array.from({length:100}, (_,i) =>
    example(i, i<50 ? '1.0' : '1.1', i<2 || (i>=50 && i<56) ? 2 : 5));
  events.push(events[0], {...events[0],delivery_id:'another-route'},
    {...example(101,'1.1',1),test:true}, example(102,null,2),
    example(103,'1.0',4,'GB'), example(104,'1.1',6), example(105,'1.2',3));
  const result = compareEvents(events,pair);
  assert.deepEqual(result.rows,[{...pair,market:'US',oldLow:2,oldTotal:50,newLow:6,newTotal:50}]);
  assert.deepEqual(result.skipped,{test:1,invalid:1,other:1,unknown:1,duplicate:2});
  assert.deepEqual(result.incompleteMarkets,['GB']);
  assert.throws(()=>compareEvents([events[0],example(0,'1.0',5)],pair),/Conflicting/);
  assert.deepEqual(compareEvents([],pair).rows,[]);
  // stdout contains only the aggregate array accepted by ReleaseDelta Portfolio.
  console.log(JSON.stringify(result.rows,null,2));
  console.error(JSON.stringify({skipped:result.skipped,incompleteMarkets:result.incompleteMarkets}));
}
