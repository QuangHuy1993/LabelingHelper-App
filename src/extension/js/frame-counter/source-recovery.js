// Read existing page state only: no frame clicks, reloads, or guessed file names.
(()=>{
 const endpoint='http://global-autolabeling-service.evad.xiaomi.srv/appen/pointcloud/contributor_proxy/v1/lidar/get_result';
 globalThis.FrameSourceRecovery={find(record,job,extraRoots=[],onlyExtra=false){
  const roots=[...extraRoots],seen=new WeakSet(),found=new Map();let visited=0;
  const own=(o,k)=>{try{const d=Object.getOwnPropertyDescriptor(o,k);return d&&'value'in d?d.value:undefined}catch{return undefined}};
  if(!onlyExtra){for(const key of ['__INITIAL_STATE__','__PRELOADED_STATE__','__NEXT_DATA__','__NUXT__']){const value=own(window,key);if(value&&typeof value==='object')roots.push(value)}
  for(const script of document.querySelectorAll('script[type="application/json"]')){if(script.textContent.length>4000000)continue;try{roots.push(JSON.parse(script.textContent))}catch{}}
  // React retains the active component props/state even when the request predates us.
  let nodes=0;for(const node of document.querySelectorAll('#app, #app *, #root, #root *')){
   if(++nodes>5000)break;
   for(const key of Object.keys(node)){if(!/^(__reactFiber\$|__reactContainer\$|__reactProps\$)/.test(key))continue;let fiber=own(node,key),hops=0;
    if(key.startsWith('__reactProps$'))roots.push(fiber);
    else while(fiber&&hops++<40){roots.push(own(fiber,'memoizedProps'),own(fiber,'memoizedState'));fiber=own(fiber,'return')}
   }
  }
  }
  const walk=(value,parentRecord,parentJob,depth)=>{
   if(!value||typeof value!=='object'||depth>20||visited++>30000||seen.has(value))return;seen.add(value);
   const explicitRecord=own(value,'recordId')??own(value,'record_id');
   const explicitJob=own(value,'jobId')??own(value,'job_id');
   const scopedRecord=explicitRecord===undefined?parentRecord:String(explicitRecord),scopedJob=explicitJob===undefined?parentJob:String(explicitJob);
   const resultUrl=own(value,'resultUrl')??own(value,'result_url');
   if(typeof resultUrl==='string')try{
    const url=new URL(resultUrl,location.href);
    if(url.hostname==='global-autolabeling-service.evad.xiaomi.srv'&&/^https?:$/.test(url.protocol)&&!url.username&&!url.password){
     const api=new URL(endpoint);api.protocol=url.protocol;
     const decoded=FrameApiSource.decode(api.href,'POST',JSON.stringify({resultUrl:url.href}));
     const id=decoded?.record||scopedRecord;
     if(id===String(record)&&(!scopedJob||!job||scopedJob===String(job))&&(!scopedRecord||scopedRecord===String(record)))found.set(url.href,{url:api.href,resultUrl:url.href,record:String(record),job:String(job||''),kind:decoded.kind});
    }
   }catch{}
   for(const key of Object.keys(value).slice(0,1000)){if(/^(?:frames|items|children|_owner|return|alternate|stateNode|child|sibling)$/.test(key))continue;const child=own(value,key);if(child&&typeof child==='object')walk(child,scopedRecord,scopedJob,depth+1)}
  };
  for(const root of roots)walk(root,null,null,0);
  return found.size===1?{ok:true,source:[...found.values()][0]}:{ok:false,reason:found.size?'Có nhiều bản dữ liệu của số liệu này, chưa xác định được bản đang dùng.':'Trang không giữ đường dẫn dữ liệu có thể đối chiếu với số liệu đang mở.'};
 },
 async recover(record,job){return this.find(record,job)}
 };
})();
