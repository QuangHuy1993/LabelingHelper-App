globalThis.FrameHistory = {
 normalize(r) {
  const match = String(r.task || '').match(/^(.*?)\/Object\s+(.+)$/);
  return {...r, recordId:String(r.recordId ?? match?.[1] ?? '').trim(),
   objectId:String(r.objectId ?? match?.[2] ?? '').trim(),
   job:String(r.job || '').trim(), projectMode:r.projectMode || 'driving'};
 },
 complete(r) {
  return r.done === true && !!r.objectId && Number.isSafeInteger(r.total) && r.total >= 0 &&
   (r.projectMode === 'parking' || [r.valid,r.invalid].every(n=>Number.isSafeInteger(n)&&n>=0)&&r.valid+r.invalid===r.total);
 },
 matches(r,origin,job,record,mode) {
  const host = value => {try{return new URL(value).host.toLowerCase()}catch{return value}};
  return host(r.origin)===host(origin) && r.job===job.trim() && r.recordId===String(record).trim() && r.projectMode===mode && !!r.objectId;
 }
};
