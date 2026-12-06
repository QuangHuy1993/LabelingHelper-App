globalThis.FrameApi={
 async workTab(preferred){
  const allowed=tab=>tab&&/^https?:\/\/global-autolabeling-service\.evad\.xiaomi\.srv\//.test(tab.url||'');
  const [active]=await chrome.tabs.query({active:true,currentWindow:true});if(allowed(active))return active;
  if(preferred){try{const previous=await chrome.tabs.get(preferred);if(allowed(previous))return previous}catch{}}
  const matches=await chrome.tabs.query({url:['http://global-autolabeling-service.evad.xiaomi.srv/*','https://global-autolabeling-service.evad.xiaomi.srv/*'],currentWindow:true});
  if(matches.length===1)return matches[0];
  if(matches.length>1){
   const taskTabs=matches.filter(t=>/annotation-task-start|mashup/i.test(t.url||''));
   const pool=taskTabs.length?taskTabs:matches;
   pool.sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0));
   if(pool[0])return pool[0];
  }
  throw Error('Mở đúng trang làm việc rồi dùng tiện ích bên cạnh trang đó.');
 },
 async readPage(tabId){
  const frames=await chrome.scripting.executeScript({target:{tabId,allFrames:true},func:()=>{
   const primary=document.querySelector('#record-0 > div:nth-child(2) > div:nth-child(1) > h4')?.textContent.trim()||'';
   let record=/\d+\s*$/.test(primary)?primary:'';
   if(!record){for(const h of document.querySelectorAll('#record-0 h4, [id^="record-"] h4')){const t=h.textContent.trim();if(/\d+\s*$/.test(t)){record=t;break}}}
   if(!record&&document.querySelector('#sidebar')){const p=new URL(location.href).searchParams.get('recordId');if(p&&/^\d+$/.test(p))record='Record '+p;}
   const row=document.querySelector('#app .frame-card-row'),labels={},categories=new Map(),seen=new Set();
   const addNode=(node,name)=>{
    const id=node.id.replace(/-cube$/,'');if(seen.has(id))return;seen.add(id);
    const value=node.querySelector('.b-ShapeLabel__value');
    const text=value?[...value.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim():'';
    labels[id]=text||(/^\d+$/.test(id)?id:'Chưa đọc số ID');
    if(!categories.has(name))categories.set(name,[]);categories.get(name).push(id);
   };
   for(const group of document.querySelectorAll('#sidebar .b-Sidebar__categories > div')){
    const name=group.querySelector('.b-Sidebar__category-header')?.textContent.trim()||'Vật thể khác';
    for(const node of group.querySelectorAll('.b-ShapeLabel[id]'))addNode(node,name);
   }
   for(const node of document.querySelectorAll('#sidebar .b-ShapeLabel[id]'))addNode(node,'Vật thể khác');
   return {record,total:row?.querySelectorAll('.frame-card').length||0,labels,categories:[...categories].map(([name,ids])=>({name,ids}))};
  }});
  const records=frames.filter(f=>f.result?.record);if(records.length!==1)throw Error('Chưa đọc được duy nhất Record ID trên trang.');
  const record=records[0].result.record.match(/(\d+)\s*$/)?.[1];if(!record)throw Error('Record ID không nhận diện được.');
  const tab=await chrome.tabs.get(tabId),url=new URL(tab.url),labels=Object.assign({},...frames.map(f=>f.result?.labels||{}));
  const categories=frames.flatMap(f=>f.result?.categories||[]),ids=[...new Set(categories.flatMap(g=>g.ids))];
  const jobKey=url.searchParams.get('jobId')||'';
  const cleanTitle=(tab.title||'').replace(/\s*[-|].*$/,'').trim();
  const jobTitle=(cleanTitle && !/^(lidar|annotation|label)/i.test(cleanTitle)) ? cleanTitle : (jobKey ? 'Job '+jobKey : 'Record '+record);
  return {tabId,record,origin:url.origin,jobKey,jobTitle,labels,categories,ids,expectedFrames:Math.max(0,...frames.map(f=>f.result?.total||0)),needsApi:true};
 },
 async readRecordMeta(tabId){
  const [frames,tab]=await Promise.all([
   chrome.scripting.executeScript({target:{tabId,allFrames:true},func:()=>{
    const primary=document.querySelector('#record-0 > div:nth-child(2) > div:nth-child(1) > h4')?.textContent.trim()||'';
    if(/\d+\s*$/.test(primary))return primary;
    for(const h of document.querySelectorAll('#record-0 h4, [id^="record-"] h4')){const t=h.textContent.trim();if(/\d+\s*$/.test(t))return t;}
    if(document.querySelector('#sidebar')){const p=new URL(location.href).searchParams.get('recordId');if(p&&/^\d+$/.test(p))return 'Record '+p;}
    return '';
   }}),
   chrome.tabs.get(tabId)
  ]);
  const records=frames.map(f=>f.result?.match(/(\d+)\s*$/)?.[1]).filter(Boolean);
  if(records.length!==1)throw Error('Record đã đổi khi đang tải. Không lưu kết quả.');
  const url=new URL(tab.url);
  return {record:records[0],origin:url.origin,jobKey:url.searchParams.get('jobId')||''};
 },
 async inspect(tabId,page){
  const current=await this.readPage(tabId);if(page&&(current.record!==page.record||current.jobKey!==page.jobKey))throw Error('Record hoặc Job đã đổi. Đọc danh sách lại.');
  const {record,jobKey,origin,labels,expectedFrames}=current;
  await chrome.scripting.executeScript({target:{tabId,allFrames:true},world:'MAIN',files:['js/frame-counter/annotation-reader.js']});
  const direct=await chrome.scripting.executeScript({target:{tabId,allFrames:true},world:'MAIN',func:(job,record)=>window.FrameAnnotationReader?.discover(job,record)||null,args:[jobKey,record]});
  const candidates=direct.filter(f=>f.result);const distinct=new Set(candidates.map(f=>JSON.stringify(f.result)));
  if(distinct.size===1){const chosen=candidates[0];return {...current,needsApi:false,frameId:chosen.frameId,annotation:chosen.result,sourceKind:'current_annotation'};}
  if(distinct.size>1)throw Error('Có nhiều số liệu đang mở. Chưa xác định được dữ liệu đúng.');
  const versions=await chrome.scripting.executeScript({target:{tabId,allFrames:true},world:'MAIN',func:()=>({current:!!window.__frameCounterApiV330,old:!!window.__frameCounterApiV3})});
  if(versions.some(f=>!f.result?.current))await chrome.scripting.executeScript({target:{tabId,allFrames:true},world:'MAIN',files:['js/frame-counter/api-source.js','js/frame-counter/page-api.js','js/frame-counter/source-recovery.js']});
  let sources=await chrome.scripting.executeScript({target:{tabId,allFrames:true},world:'MAIN',func:(record,job)=>window.__frameCounterApiV330?.describe(record,job)||null,args:[record,jobKey]});
  {
   await chrome.scripting.executeScript({target:{tabId,allFrames:true},world:'MAIN',files:['js/frame-counter/source-recovery.js']});
   const recovered=await chrome.scripting.executeScript({target:{tabId,allFrames:true},world:'MAIN',func:async(record,job)=>window.FrameSourceRecovery?.recover(record,job),args:[record,jobKey]});
   const candidates=recovered.filter(f=>f.result?.ok);const urls=new Set(candidates.map(f=>f.result.source.resultUrl));
   if(urls.size===1){for(const candidate of candidates)await chrome.scripting.executeScript({target:{tabId,frameIds:[candidate.frameId]},world:'MAIN',func:source=>window.__frameCounterApiV330?.recover(source),args:[candidate.result.source]});
    sources=await chrome.scripting.executeScript({target:{tabId,allFrames:true},world:'MAIN',func:(record,job)=>window.__frameCounterApiV330?.describe(record,job)||null,args:[record,jobKey]});
   }
  }
  const available=sources.filter(f=>f.result?.available).sort((a,b)=>b.result.at-a.result.at);
  let network=null;
  if(!available.length){const observed=await chrome.runtime.sendMessage({type:'frame-api-source',tabId,record,jobKey});if(observed?.ok)network=observed.source;else throw Error('Chưa tìm được dữ liệu đúng của số liệu đang mở. Giữ nguyên lựa chọn; bạn có thể mở tệp dữ liệu để tính tiếp.')}
  return {...current,needsApi:false,tabId,record,origin,frameId:network?Math.max(0,network.frameId):available[0].frameId,capturedAt:network?network.at:available[0].result.at,network,sourceKind:network?network.kind:available[0].result.kind,jobKey,labels,expectedFrames};
 },
 async load(ctx,mode,targetIds=null){
  if(ctx.cancelled)throw Error('Đã dừng.');
  const meta=await this.readRecordMeta(ctx.tabId);
  if(meta.origin!==ctx.origin)throw Error('Trang làm việc đã đổi. Lấy danh sách lại.');
  if(meta.record!==ctx.record)throw Error('Record đã đổi. Đọc dữ liệu API lại trước khi đếm.');
  if(ctx.cancelled)throw Error('Đã dừng.');
  const idsArg=Array.isArray(targetIds)?targetIds:null;
  let response;
  if(ctx.annotation){
   response=await chrome.scripting.executeScript({target:{tabId:ctx.tabId,frameIds:[ctx.frameId]},world:'MAIN',func:async(source,ids)=>{
    const slim=(raw,list)=>{if(!raw||!raw.data||!Array.isArray(raw.data.frames))return raw;const set=list?new Set(list):null;return {code:raw.code,data:{frames:raw.data.frames.map(f=>({frameId:f?.frameId,items:Array.isArray(f?.items)?f.items.map(it=>it?.isEmpty===true?{isEmpty:true}:(set&&!set.has(String(it?.id??'').trim())?{id:it?.id}:{id:it?.id,category:it?.category,labels:it?.labels})):f?.items}))}}};
    try{const res=await window.FrameAnnotationReader.load(source);return {ok:true,value:{...res,data:slim(res.data,ids)}}}catch(e){return {ok:false,error:e.name==='AbortError'?'Đã dừng hoặc hết thời gian đọc.':e.message}}
   },args:[ctx.annotation,idsArg]});
  }else if(ctx.network){
   const latest=await chrome.runtime.sendMessage({type:'frame-api-source',tabId:ctx.tabId,record:ctx.record,jobKey:ctx.jobKey});
   if(!latest?.ok||latest.source.requestId!==ctx.network.requestId)throw Error('Nguồn API đã đổi hoặc hết hiệu lực. Bấm Đọc dữ liệu API lại.');
   response=await chrome.scripting.executeScript({target:{tabId:ctx.tabId,frameIds:[ctx.frameId]},world:'MAIN',func:async(source,ids)=>{
    const slim=(raw,list)=>{if(!raw||!raw.data||!Array.isArray(raw.data.frames))return raw;const set=list?new Set(list):null;return {code:raw.code,data:{frames:raw.data.frames.map(f=>({frameId:f?.frameId,items:Array.isArray(f?.items)?f.items.map(it=>it?.isEmpty===true?{isEmpty:true}:(set&&!set.has(String(it?.id??'').trim())?{id:it?.id}:{id:it?.id,category:it?.category,labels:it?.labels})):f?.items}))}}};
    const control=new AbortController();window.__frameCounterApiNetworkAbort=control;const timeout=setTimeout(()=>control.abort(),45000);
    try{const r=await fetch(source.url,{method:source.method,body:source.method==='GET'?undefined:source.body,headers:[...source.headers,['X-Frame-Counter-Read','1']],credentials:'include',cache:'no-store',redirect:'error',signal:control.signal});if(!r.ok)throw Error('API trả HTTP '+r.status+'. Kiểm tra phiên đăng nhập và tải lại tab.');return {ok:true,value:{data:slim(await r.json(),ids),loadedAt:Date.now()}}}catch(e){return {ok:false,error:e.name==='AbortError'?'Đã dừng hoặc hết thời gian tải API.':e.message}}finally{clearTimeout(timeout);if(window.__frameCounterApiNetworkAbort===control)window.__frameCounterApiNetworkAbort=null}
   },args:[latest.source,idsArg]});
  }else response=await chrome.scripting.executeScript({target:{tabId:ctx.tabId,frameIds:[ctx.frameId]},world:'MAIN',func:async(record,job,at,ids)=>{
   const slim=(raw,list)=>{if(!raw||!raw.data||!Array.isArray(raw.data.frames))return raw;const set=list?new Set(list):null;return {code:raw.code,data:{frames:raw.data.frames.map(f=>({frameId:f?.frameId,items:Array.isArray(f?.items)?f.items.map(it=>it?.isEmpty===true?{isEmpty:true}:(set&&!set.has(String(it?.id??'').trim())?{id:it?.id}:{id:it?.id,category:it?.category,labels:it?.labels})):f?.items}))}}};
   try{const api=window.__frameCounterApiV330;if(!api)throw Error('Trang chưa nạp bộ đọc API. Tải lại trang.');if(api.describe(record,job)?.at!==at)throw Error('API đã có phiên bản mới. Bấm Đọc dữ liệu API lại.');const res=await api.load(record,job);return {ok:true,value:{...res,data:slim(res.data,ids)}}}catch(e){return {ok:false,error:e.name==='AbortError'?'Đã dừng hoặc hết thời gian tải API.':e.message}}
  },args:[ctx.record,ctx.jobKey,ctx.capturedAt,idsArg]});
  const output=response[0]?.result;if(!output?.ok)throw Error(output?.error||'Không có phản hồi API.');
  if(ctx.cancelled)throw Error('Đã dừng.');
  if(ctx.network){const latest=await chrome.runtime.sendMessage({type:'frame-api-source',tabId:ctx.tabId,record:ctx.record,jobKey:ctx.jobKey});if(!latest?.ok||latest.source.requestId!==ctx.network.requestId)throw Error('Nguồn API đổi trong khi tải. Đọc lại API, chưa lưu kết quả.');}
  const finalMeta=await this.readRecordMeta(ctx.tabId);if(finalMeta.jobKey!==ctx.jobKey||finalMeta.record!==ctx.record)throw Error('Số liệu hoặc Job đã đổi. Không lưu kết quả.');
  const parsed=FrameApiCount(output.value.data,mode,idsArg);if(ctx.expectedFrames&&parsed.frames!==ctx.expectedFrames)throw Error('API có '+parsed.frames+' frame nhưng công cụ đang hiển thị '+ctx.expectedFrames+'. Không lưu để tránh đếm nhầm bản dữ liệu.');
  return {...parsed,loadedAt:output.value.loadedAt};
 },
 async cancel(ctx){if(ctx)ctx.cancelled=true;if(ctx)await chrome.scripting.executeScript({target:{tabId:ctx.tabId,frameIds:[ctx.frameId]},world:'MAIN',func:()=>{window.__frameCounterApiV330?.cancel();window.__frameCounterApiNetworkAbort?.abort()}})}
};
