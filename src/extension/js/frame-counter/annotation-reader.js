// Direct read of annotation data already requested by the labeling page.
// URLs are copied from Resource Timing; no initialization or save request is replayed.
(()=>{
 const entries=()=>performance.getEntriesByType('resource').map(e=>{try{const u=new URL(e.name);return u.origin===location.origin?u:null}catch{return null}}).filter(Boolean);
 const tagOf=data=>{try{const u=new URL(data?.data?.baseUrl);const uuid=u.searchParams.get('uuid'),name=u.searchParams.get('name');if(!uuid||!name?.startsWith('manifest_'+uuid+'_')||!name.endsWith('.json'))return '';return name.slice('manifest_'.length,-5)}catch{return ''}};
 const own=(o,k)=>{try{const d=Object.getOwnPropertyDescriptor(o,k);return d&&'value'in d?d.value:undefined}catch{return undefined}};
 const baseFor=tag=>{
  const found=new Set(),seen=new WeakSet(),queue=[];let n=0;
  const accept=value=>{if(typeof value!=='string')return;try{const u=new URL(value,location.href);if(u.origin===location.origin&&u.pathname.endsWith('/manifest')&&tagOf({data:{baseUrl:u.href}})===tag)found.add(u.href)}catch{}};
  for(const u of entries()){accept(u.href);accept(u.searchParams.get('baseUrl'));}
  if(found.size===1)return [...found][0];
  for(const k of Object.getOwnPropertyNames(window)){const v=own(window,k);if(v&&typeof v==='object'&&v!==window&&v!==document)queue.push([v,0]);else accept(v)}
  if(found.size===1)return [...found][0];
  let nodes=0;for(const node of document.querySelectorAll('#app, #app > *, #root, #root > *')){if(++nodes>400)break;for(const k of Object.getOwnPropertyNames(node))if(/^(?:__react|__vue|_reactRoot)/.test(k))queue.unshift([own(node,k),0])}
  for(let i=0;i<queue.length&&n++<15000;i++){
   const [o,depth]=queue[i];if(!o||typeof o!=='object'||seen.has(o)||depth>14)continue;seen.add(o);
   let keys;try{keys=Object.getOwnPropertyNames(o)}catch{continue}
   for(const k of keys.slice(0,800)){if(/^(?:frames|items|parentNode|ownerDocument|childNodes|parentElement|window|top|parent|document|alternate|return)$/.test(k))continue;const v=own(o,k);if(typeof v==='string')accept(v);else if(v&&typeof v==='object'&&queue.length<30000)queue.push([v,depth+1])}
   if(found.size===1)return [...found][0];
  }
  return found.size===1?[...found][0]:null;
 };
 const jobNow=()=>{try{return new URL(window.top.location.href).searchParams.get('jobId')||''}catch{return ''}};
 globalThis.FrameAnnotationReader={
  discover(job,record,resolveBase=true){const urls=entries();const latest=path=>urls.filter(u=>u.pathname.replace(/\/$/,'').endsWith('/'+path)&&(!u.searchParams.has('jobId')||u.searchParams.get('jobId')===String(job))).at(-1)?.href;
   const annotation=latest('get_annotation');if(!annotation)return null;
   const frame=urls.filter(u=>u.pathname.replace(/\/$/,'').endsWith('/get_frame')&&u.searchParams.has('tag')).at(-1);
   const tag=frame?.searchParams.get('tag');if(!tag)return null;const fileName=new URL(annotation).searchParams.get('fileName');const match=fileName?.match(/\.(\d+)\.[A-Za-z][A-Za-z0-9_-]*\./);if(!fileName||!match||String(record)!==match[1]||!fileName.startsWith(String(job)+'.'))return null;const baseUrl=resolveBase?baseFor(tag):null;return {annotation,tag,baseUrl,record:String(record),documentUrl:location.href,job:String(job||'')};
  },
  async load(source){
   const check=()=>{if(location.href!==source.documentUrl||(source.job&&jobNow()!==source.job))throw Error('Số liệu hoặc Job đã đổi. Lấy danh sách lại.');const latest=this.discover(source.job,source.record,false);if(!latest||latest.annotation!==source.annotation||(source.tag&&latest.tag!==source.tag))throw Error('Nguồn dữ liệu đã đổi. Lấy danh sách lại.')};
   if(!source.baseUrl)throw Error('Chưa tìm được thông tin kết nối của số liệu trong trang đang mở. Chưa gửi yêu cầu đọc.');check();const control=new AbortController();window.__frameCounterApiNetworkAbort=control;const timer=setTimeout(()=>control.abort(),45000);
   const get=async url=>{const response=await fetch(url,{method:'POST',body:JSON.stringify({baseUrl:source.baseUrl}),credentials:'include',cache:'no-store',redirect:'error',signal:control.signal,headers:{'Content-Type':'application/json','X-Frame-Counter-Read':'1'}});if(!response.ok)throw Error('HTTP '+response.status+' khi đọc dữ liệu.');const data=await response.json();if(data?.message&&data?.data===undefined)throw Error('Không đọc được dữ liệu: '+data.message);if(data?.code!==undefined&&data.code!==0)throw Error('Dữ liệu trả mã lỗi.');return data};
   try{
    const data=await get(source.annotation);
    if(tagOf(data)!==source.tag)throw Error('Bản gán nhãn không khớp số liệu đang mở. Chưa lưu kết quả.');
    if(!Array.isArray(data?.data?.frames)||!data.data.frames.length||!data.data.frames.every(f=>f&&typeof f==='object'&&Array.isArray(f.items)))throw Error('Dữ liệu khung chưa đầy đủ hoặc không khớp.');
    check();
    return {data,loadedAt:Date.now()};
   }finally{clearTimeout(timer);if(window.__frameCounterApiNetworkAbort===control)window.__frameCounterApiNetworkAbort=null}
  }
 };
})();
