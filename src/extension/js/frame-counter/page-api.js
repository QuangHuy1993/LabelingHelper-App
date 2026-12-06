// Runs in the page MAIN world. Observe only the existing lidar/get_result request.
// Auth headers stay in this page closure, never in extension storage or backups.
(()=>{
 if(window.__frameCounterApiV330)return;
 try{if(performance&&typeof performance.setResourceTimingBufferSize==='function')performance.setResourceTimingBufferSize(1500)}catch{}
 const originalFetch=window.fetch.bind(window),requests=[];let controller=null;
 const recordNow=()=>{for(const doc of [document,(()=>{try{return window.top.document}catch{return null}})()]){if(!doc)continue;const primary=doc.querySelector('#record-0 > div:nth-child(2) > div:nth-child(1) > h4')?.textContent||'';const m1=primary.match(/(\d+)\s*$/);if(m1)return m1[1];for(const h of doc.querySelectorAll('#record-0 h4, [id^="record-"] h4')){const m2=(h.textContent||'').trim().match(/(\d+)\s*$/);if(m2)return m2[1]}}return new URL(location.href).searchParams.get('recordId')||''};
 const jobNow=()=>{try{return new URL(window.top.location.href).searchParams.get('jobId')||''}catch{return new URL(location.href).searchParams.get('jobId')||''}};
 const stats={seen:0,accepted:0,lastReason:''};
 const target=value=>{try{const u=new URL(value,location.href);return u.hostname==='global-autolabeling-service.evad.xiaomi.srv'&&u.pathname.replace(/\/$/,'').endsWith('/lidar/get_result')}catch{return false}};
 const capture=(url,method,body,headers)=>{
  stats.seen++;let source;try{source=FrameApiSource.decode(url,method,body)}catch{stats.lastReason='Không phân tích được request API';return null}
  if(!source){stats.lastReason='Request không có resultUrl';return null}
  if(!source.record&&source.kind!=='prev_label'){stats.lastReason='Đã thấy API nhưng chưa xác minh được Record trong resultUrl';return null}
  stats.accepted++;stats.lastReason='';
  const entry={url,method:String(method).toUpperCase(),body,headers,record:source.record,fileRecord:source.record,recordStart:recordNow(),documentUrl:location.href,kind:source.kind,job:jobNow(),at:Math.max(Date.now(),(requests.at(-1)?.at||0)+1),ready:false};requests.push(entry);while(requests.length>6)requests.shift();return entry;
 };
 const bind=entry=>{const current=recordNow();if(entry.kind==='prev_label'&&(entry.documentUrl!==location.href||entry.job!==jobNow()||(entry.recordStart&&entry.recordStart!==current))){entry.ready=false;stats.lastReason='Record đổi trong lúc nhận prev_label';return}entry.record=entry.fileRecord||current;if(!entry.record){entry.ready=false;stats.lastReason='prev_label chưa gắn được Record đang mở'}};
 window.fetch=function(input,init){
  const url=typeof input==='string'||input instanceof URL?String(input):input?.url;
  if(!target(url))return originalFetch(input,init);
  let copy;try{copy=new Request(input,init).clone()}catch{return originalFetch(input,init)}
  if(copy.headers.has('X-Frame-Counter-Read'))return originalFetch(input,init);
  const pending=copy.text().then(body=>capture(copy.url,copy.method,body,[...copy.headers])).catch(()=>null);
  const response=originalFetch(input,init);
  response.then(async r=>{const entry=await pending;if(entry){entry.ready=r.ok;bind(entry)}}).catch(()=>{});
  return response;
 };
 const meta=new WeakMap(),xhr=XMLHttpRequest.prototype,open=xhr.open,send=xhr.send,setHeader=xhr.setRequestHeader;
 xhr.open=function(method,url,...rest){meta.set(this,{method:String(method).toUpperCase(),url:new URL(url,location.href).href,headers:[]});return open.call(this,method,url,...rest)};
 xhr.setRequestHeader=function(name,value){meta.get(this)?.headers.push([name,value]);return setHeader.call(this,name,value)};
 xhr.send=function(body){const m=meta.get(this);if(m&&target(m.url)){const entry=capture(m.url,m.method,body,m.headers);if(entry)this.addEventListener('loadend',()=>{entry.ready=this.status>=200&&this.status<300;bind(entry)},{once:true})}return send.call(this,body)};
 const find=(record,job)=>requests.filter(r=>r.ready&&r.record===String(record)&&(!job||r.job===job)).sort((a,b)=>b.at-a.at)[0];
 window.__frameCounterApiV330=Object.freeze({
  recover(source){
   if(!source||source.record!==recordNow()||(source.job&&source.job!==jobNow())||!target(source.url))return false;
   const decoded=FrameApiSource.decode(source.url,'POST',JSON.stringify({resultUrl:source.resultUrl}));
   if(!decoded||new URL(decoded.resultUrl).hostname!==new URL(source.url).hostname||(decoded.record&&decoded.record!==source.record))return false;
   const entry={url:source.url,method:'POST',body:JSON.stringify({resultUrl:source.resultUrl}),headers:[['Content-Type','application/json']],record:source.record,fileRecord:source.record,recordStart:source.record,documentUrl:location.href,kind:source.kind,job:source.job,at:Math.max(Date.now(),(requests.at(-1)?.at||0)+1),ready:true};requests.push(entry);while(requests.length>6)requests.shift();return true;
  },
  describe(record,job){const r=find(record,job);return r?{available:true,at:r.at,record:r.record,kind:r.kind}:{available:false,hook:true,seen:stats.seen,accepted:stats.accepted,reason:stats.lastReason}},
  cancel(){controller?.abort()},
  async load(record,job){
   const r=find(record,job);if(!r)throw Error('Chưa nhận request API của Record này. Lưu dữ liệu trên công cụ, tải lại trang rồi bấm Đọc dữ liệu API.');
   if(recordNow()&&recordNow()!==String(record))throw Error('Record trên trang đã thay đổi. Đọc dữ liệu lại.');
   if(job&&jobNow()!==job)throw Error('Job trên trang đã thay đổi. Đọc dữ liệu lại.');
   controller?.abort();const own=new AbortController();controller=own;const timeout=setTimeout(()=>own.abort(),45000);
   try{
    const response=await originalFetch(r.url,{method:r.method,body:r.method==='GET'?undefined:r.body,headers:[...r.headers,['X-Frame-Counter-Read','1']],credentials:'include',cache:'no-store',redirect:'error',signal:own.signal});
    if(!response.ok)throw Error('API trả HTTP '+response.status+'. Kiểm tra phiên đăng nhập rồi tải lại trang.');
    const data=await response.json();
    if(find(record,job)!==r||(recordNow()&&recordNow()!==String(record)))throw Error('Nguồn API hoặc Record vừa thay đổi. Đọc dữ liệu lại để tránh nhầm Record.');
    return {data,record:String(record),capturedAt:r.at,loadedAt:Date.now()};
   }finally{clearTimeout(timeout);if(controller===own)controller=null}
  }
 });
})();
