// ReleaseDelta | Merge daily Apify JSON exports locally. Node 20+, no dependencies.
// node merge-reviews.mjs --demo
// node merge-reviews.mjs APP_ID ios|play OLD NEW daily1.json daily2.json
// Add --request US before the filenames ONLY for previously anonymized text.
import {readFileSync, statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

function clean(x) {
  return typeof x === 'string' && x.length > 0 && x.length <= 160 &&
    x === x.trim() && !/[\u0000-\u001f\u007f]/.test(x) && !/^[=@+-]/.test(x);
}
function id(x) { return Number.isSafeInteger(x) && x > 0 ? String(x) : x; }
function stamp(x) {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(x))
    return NaN;
  const day = new Date(x.slice(0,10)+'T00:00:00Z');
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10) !== x.slice(0,10)) return NaN;
  return Date.parse(x);
}
function sourceStore(row) {
  if (row.store === 'googlePlay' || row.store === 'google_play') return 'play';
  if (row.store === 'appStore' || row.store === 'app_store' ||
      (row.type === 'review' && !row.store && /^\d+$/.test(id(row.appId)))) return 'ios';
  return null;
}
export function mergeReviews(rows, {app, store, previous, current, requestMarket}) {
  if (![app,previous,current].every(clean) || previous === current || !['ios','play'].includes(store))
    throw Error('Specify one app ID, ios or play, and two different version strings.');
  if (requestMarket !== undefined && !/^[A-Z]{2}$/.test(requestMarket))
    throw Error('Use a two-letter country code, e.g. US.');
  const stats = {input:0, metadata:0, other:0, invalid:0, repeated:0, conflicts:0, unversioned:0, unrated:0, otherVersion:0, included:0};
  const latest = new Map(), groups = new Map(), incomplete = [];
  const request = {baseline:[],current:[]};
  for (const r of rows) {
    stats.input++;
    if (!r || typeof r !== 'object' || Array.isArray(r)) { stats.invalid++; continue; }
    if (r.type === 'app') { stats.metadata++; continue; }
    const shop = sourceStore(r), appId = id(r.appId ?? r.app_id);
    if (!shop || !clean(appId)) { stats.invalid++; continue; }
    if (shop !== store || appId !== app) { stats.other++; continue; }
    const rid = id(r.reviewId ?? r.review_id);
    const market = typeof r.country === 'string' ? r.country.toUpperCase() : '';
    if (!clean(rid) || !/^[A-Z]{2}$/.test(market)) { stats.invalid++; continue; }
    const key = JSON.stringify([market,rid]);
    const time = stamp(r.date ?? r.review_date ?? r.reviewedAt);
    const v = r.appVersion ?? r.app_version;
    const version = clean(v) ? v : null;
    const rating = Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5 ? r.rating : null;
    const text = requestMarket === market && typeof r.text === 'string' ? r.text.trim() : '';
    const old = latest.get(key);
    if (old) stats.repeated++;
    // An undated copy can be newer than all dated copies. Quarantine the ID.
    if (!Number.isFinite(time) || old?.undated) {
      latest.set(key,{undated:true}); continue;
    }
    if (!old || time > old.time) latest.set(key,{market,time,version,rating,text});
    else if (time === old.time && (version !== old.version || rating !== old.rating || text !== old.text))
      old.conflict = true;
  }
  if (stats.input && stats.invalid === stats.input) throw Error('No recognized review rows. Check the export schema.');
  for (const row of latest.values()) {
    if (row.undated || row.conflict) { stats.conflicts++; continue; }
    const {market,version,rating,text} = row;
    if (!version) { stats.unversioned++; continue; }
    if (!rating) { stats.unrated++; continue; }
    if (version !== previous && version !== current) { stats.otherVersion++; continue; }
    if (!groups.has(market)) groups.set(market,{app,store:store==='ios'?'iOS':'Google Play',market,previous,current,oldLow:0,oldTotal:0,newLow:0,newTotal:0});
    const g = groups.get(market), before = version === previous, side = before?'old':'new';
    g[side+'Total']++;
    if (rating <= 2) g[side+'Low']++;
    stats.included++;
    if (requestMarket === market) {
      if (!text || text.length > 10000) throw Error('Each included review needs 1–10,000 characters for text analysis.');
      request[before?'baseline':'current'].push({rating,text});
    }
  }
  const markets = [];
  for (const market of [...groups.keys()].sort()) {
    const g = groups.get(market);
    if (g.oldTotal && g.newTotal) markets.push(g);
    else incomplete.push({market,oldTotal:g.oldTotal,newTotal:g.newTotal});
  }
  if (requestMarket) {
    if (![request.baseline,request.current].every(g=>g.length>=1 && g.length<=5000))
      throw Error('A request needs 1–5,000 reviews per version in the selected market.');
    if (Buffer.byteLength(JSON.stringify(request))>4*1024*1024) throw Error('Request exceeds 4 MiB.');
  }
  return {markets,incomplete,stats,...(requestMarket?{request}:{})};
}
function* readFiles(files) {
  for (const f of files) {
    const info = statSync(f);
    if (!info.isFile() || info.size>32*1024*1024) throw Error('Use regular JSON files up to 32 MiB each.');
    let data;
    try { data=JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,'')); }
    catch { throw Error('Could not read a JSON array. Check file encoding and syntax.'); }
    if (!Array.isArray(data)) throw Error('Each export must be a JSON array.');
    yield* data;
  }
}
const sample = (reviewId, appVersion, rating, day, country='US')=>({
  type:'review',appId:'1001',country,reviewId,appVersion,rating,
  date:'2026-10-'+day+'T12:00:00Z',text:rating<3?'Login stalled':'Works well'
});
function cli(args) {
  let [app,store,previous,current,...files]=args, requestMarket, rows;
  if (app==='--demo') {
    app='1001'; store='ios'; previous='2.4'; current='2.5';
    rows=[{type:'app',version:'2.5'},sample('a','2.4',5,'01'),sample('b','2.4',2,'01'),
      sample('b','2.5',4,'02'),sample('c','2.5',1,'02'),sample('a','2.4',5,'01'),
      sample('d',null,2,'02'),sample('a','2.5',3,'02','GB')];
    const result=mergeReviews(rows,{app,store,previous,current});
    assert.deepEqual(result.markets.map(m=>[m.market,m.oldLow,m.oldTotal,m.newLow,m.newTotal]),[['US',0,1,1,2]]);
    assert.equal(result.stats.repeated,2);
    assert.equal(result.incomplete[0].market,'GB');
  } else {
    if (files[0]==='--request') { files.shift(); requestMarket=(files.shift()||'').toUpperCase(); }
    if (!files.length) throw Error('Usage: node merge-reviews.mjs APP_ID ios|play OLD NEW [--request US] FILE.json ...');
    rows=readFiles(files);
  }
  const {markets,incomplete,stats,request}=mergeReviews(rows,{app,store,previous,current,requestMarket});
  console.error(JSON.stringify({stats,incomplete}));
  if (!markets.length) throw Error('No complete pair. Check the IDs, review dates, versions and countries.');
  if (request) console.error('Local draft only. Inspect all text for personal data before sharing.');
  console.log(JSON.stringify(request ?? markets));
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {cli(process.argv.slice(2));} catch (e) {console.error(e.message);process.exitCode=1;}
}
