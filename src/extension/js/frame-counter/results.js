// Reporting identity is independent of run id, worker name and DOM representation.
globalThis.FrameResults={
 host(origin){try{return new URL(origin).host.toLowerCase()}catch{return origin||''}},
 normalize(row){const r=FrameHistory.normalize(row);return {...r,objectDisplayId:String(r.objectDisplayId||(/^\d+$/.test(r.objectId)?r.objectId:'')).trim()}},
 scope(r){return [r.date,this.host(r.origin),r.job,r.projectMode,r.recordId,r.kind]},
 dedupe(rows){
  const normalized=rows.map(r=>this.normalize(r));const aliases=new Map();
  for(const r of normalized)if(r.objectDisplayId&&r.objectDisplayId!=='Chưa đọc số ID')aliases.set(JSON.stringify([this.host(r.origin),r.job,r.projectMode,r.recordId,r.objectId]),r.objectDisplayId);
  const map=new Map();
  for(const r of normalized){
   const display=r.objectDisplayId||aliases.get(JSON.stringify([this.host(r.origin),r.job,r.projectMode,r.recordId,r.objectId]));
   const id=display&&display!=='Chưa đọc số ID'?'number:'+display:'object:'+r.objectId;
   const key=JSON.stringify([...this.scope(r),r.objectId?id:'task:'+r.task]);const old=map.get(key);
   const done=FrameHistory.complete(r),oldDone=old&&FrameHistory.complete(old);
   if(!old||(done&&!oldDone)||(done===oldDone&&String(r.updatedAt||'')>=String(old.updatedAt||'')))map.set(key,display?{...r,objectDisplayId:display}:r);
  }
  return [...map.values()];
 },
 group(rows){const groups=new Map();for(const r of this.dedupe(rows).filter(r=>FrameHistory.complete(r))){const key=JSON.stringify(this.scope(r));if(!groups.has(key))groups.set(key,{date:r.date,job:r.job,recordId:r.recordId,projectMode:r.projectMode,kind:r.kind,total:0,valid:0,invalid:0,objects:0,rows:[]});const g=groups.get(key);g.total+=r.total;g.valid+=r.valid||0;g.invalid+=r.invalid||0;g.objects++;g.rows.push(r)}return [...groups.values()].sort((a,b)=>a.job.localeCompare(b.job)||a.recordId.localeCompare(b.recordId,undefined,{numeric:true})||a.kind.localeCompare(b.kind))}
};
