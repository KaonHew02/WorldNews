/* 花费、打勾这些小改动怎样写进档案 */
const okKey = s => typeof s === 'string' && s.length > 0 && s.length < 200 && !/__proto__|constructor|prototype/.test(s);
function applyOps(db, ops) {
  for (const o of ops) {
    if (!okKey(o.c) || !okKey(o.id)) continue; const col = db[o.c] = db[o.c] || {};
    if (o.op === 'delete') delete col[o.id]; else if (o.op === 'update') col[o.id] = { ...(col[o.id] || {}), ...o.data }; else if (o.op === 'set') col[o.id] = o.data;
  }
  return db;
}
module.exports = { applyOps };
