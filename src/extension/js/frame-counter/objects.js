(()=>{const el=id=>document.getElementById(id);const normalize=FrameHistory.normalize;const sameRecord=(r,ctx,job,mode)=>FrameHistory.matches(r,ctx.origin,job,ctx.record,mode);const complete=FrameHistory.complete;let context=null,items=[],selected=new Set(),busy=false;let computed=[];let categories=[];let imported=null;let labels={};const displayId=id=>labels[id]||(/^\d+$/.test(id)?id:'Chưa đọc số ID');let history=[];const alignSaved=rows=>FrameResults.dedupe(rows).map(normalize).map(r=>{const number=r.objectDisplayId||(/^\d+$/.test(r.objectId)?r.objectId:'');const matches=items.filter(id=>displayId(id)===number);return !items.includes(r.objectId)&&matches.length===1?{...r,objectId:matches[0]}:r});const mergeComputed=incoming=>{const map=new Map(computed.map(r=>[r.id,r]));for(const r of incoming){const old=map.get(r.id);if(r.valid===null&&old&&old.valid!==null)continue;map.set(r.id,r)}computed=[...map.values()]};const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};const identity=()=>JSON.stringify([el('day').value,el('job').value.trim(),el('task').value,el('kind').value]);const draw=()=>{el('objects').replaceChildren();let lastCategory=null;for(const id of items){const category=categories.find(group=>group.ids.includes(id))?.name||'Vật thể khác';if(category!==lastCategory){const heading=document.createElement('div');heading.className='object-category';heading.textContent=category;el('objects').append(heading);lastCategory=category}const label=document.createElement('label');label.className='check';const check=document.createElement('input');check.type='checkbox';check.checked=selected.has(id);check.onchange=()=>{check.checked?selected.add(id):selected.delete(id);count()};const content=document.createElement('span');content.className='object-label-content';const title=document.createElement('span');title.textContent='ID '+displayId(id);const badge=document.createElement('small');const past=history.filter(r=>r.objectId===id&&r.done&&(r.projectMode==='parking'||(Number.isSafeInteger(r.valid)&&Number.isSafeInteger(r.invalid)&&r.total===r.valid+r.invalid))).sort((a,b)=>b.date.localeCompare(a.date));const todayRecord=past.find(r=>r.date===el('day').value);const entry=todayRecord||past[0];badge.className='object-state '+(todayRecord?'state-today':entry?'state-past':'state-new');badge.textContent=todayRecord?'Đã làm hôm nay':entry?'Đã làm '+entry.date.split('-').reverse().join('/'):'Chưa làm';badge.title=entry?'Ngày '+entry.date+' • '+(entry.kind==='new'?'Mới':'Sửa')+' • '+entry.total+' khung • Hợp lệ '+entry.valid+' • Không hợp lệ '+entry.invalid:'Chưa có kết quả kiểm tra hoàn chỉnh';content.append(title,badge);label.append(check,content);el('objects').append(label)}count()};const count=()=>{
 const completeRows=computed.filter(r=>r.projectMode==='parking'||(Number.isSafeInteger(r.valid)&&Number.isSafeInteger(r.invalid)&&r.valid+r.invalid===r.total));
 const pending=[...selected].filter(id=>!history.some(r=>r.objectId===id&&complete(r))&&!completeRows.some(r=>r.id===id));
 const partial=computed.filter(r=>!completeRows.includes(r));const box=el('selectionmetrics');
 if(box&&!context){box.textContent='Chưa chọn số liệu. Kết quả đã lưu vẫn ở bên dưới.';}else if(box){const total=completeRows.reduce((sum,r)=>sum+r.total,0),valid=completeRows.reduce((sum,r)=>sum+(r.valid||0),0),invalid=completeRows.reduce((sum,r)=>sum+(r.invalid||0),0);
 box.textContent=(context?'Công việc: '+el('job').value.trim()+'\nSố liệu '+context.record+' • '+(el('kind').value==='new'?'Mới':'Sửa')+' • Ngày '+el('day').value+'\n':'')+'Đã hoàn thành: '+total+' khung / '+completeRows.length+' vật thể'+(el('projectmode').value==='parking'?'':'\nHợp lệ: '+valid+' • Không hợp lệ: '+invalid)+(pending.length?'\nCòn '+pending.length+' vật thể đã chọn chưa tính xong':'')+(partial.length?'\nĐang đọc: '+partial.reduce((sum,r)=>sum+r.total,0)+' khung (chưa tính vào kết quả)':'');}
 el('selectedcount').textContent=context?'Đã chọn '+selected.size+' / '+items.length+' vật thể':'Chưa có danh sách vật thể';el('allobjects').checked=items.length>0&&selected.size===items.length;el('allobjects').indeterminate=selected.size>0&&selected.size<items.length;
};const reset=()=>{if(typeof scanning!=='undefined'&&scanning)return;context=null;items=[];categories=[];imported=null;labels={};computed=[];history=[];selected.clear();el('task').value='';el('total').value='';draw();el('status').textContent='Bấm Lấy danh sách vật thể để bắt đầu số liệu này.'};const restore=async()=>{const s=await chrome.storage.local.get('objectSelections');const previous=(s.objectSelections||{})[identity()];selected=new Set((previous?.ids||[]).filter(id=>items.includes(id)));const state=await chrome.storage.local.get('records');history=alignSaved(state.records||[]).filter(r=>sameRecord(r,context,el('job').value.trim(),el('projectmode').value));computed=history.filter(r=>r.date===el('day').value&&r.kind===el('kind').value&&complete(r)).map(r=>({id:r.objectId,projectMode:r.projectMode,total:r.total,valid:r.valid,invalid:r.invalid}));draw()};
el('read').onclick=async()=>{
 if(busy||scanning)return;const previousTab=context?.tabId;busy=true;for(const id of ['read','calculate','job','projectmode','kind','day'])el(id).disabled=true;reset();
 try{
  const tab=await FrameApi.workTab(previousTab);
  el('status').textContent='Đang lấy danh sách vật thể…';
  const page=await FrameApi.readPage(tab.id);context=page;
  if(!el('job').value.trim()){el('job').value=page.jobTitle||('Job '+(page.jobKey||page.record));el('job').dispatchEvent(new Event('change'));}
  el('task').value=page.record;el('total').value=page.expectedFrames||'Chưa xác định';
  items=page.ids;labels=page.labels;categories=page.categories;
  let apiError='';
  if(!items.length){
   try{const ctx=await FrameApi.inspect(tab.id,page);const api=await FrameApi.load(ctx,el('projectmode').value);context=ctx;el('total').value=api.frames;items=api.rows.map(r=>r.id);labels={};const grouped=new Map();for(const r of api.rows){labels[r.id]=ctx.labels[r.id]||(/^\d+$/.test(r.id)?r.id:'Chưa đọc số ID');if(!grouped.has(r.category))grouped.set(r.category,[]);grouped.get(r.category).push(r.id)}categories=[...grouped].map(([name,ids])=>({name,ids}));}catch(e){apiError=FrameMessages.error(e)}
  }
  await restore();await chrome.storage.local.set({activeJob:el('job').value.trim(),activeKind:el('kind').value,activeProjectMode:el('projectmode').value});
  el('status').textContent='Số liệu '+page.record+' • '+items.length+' vật thể. '+(items.length?'Chọn những vật thể đã làm xong rồi bấm Tính kết quả.':'Chưa có danh sách. Mở các nhóm vật thể trên công cụ rồi lấy danh sách lại. '+apiError);
 }catch(e){if(!context)reset();el('status').textContent=FrameMessages.error(e)}finally{busy=false;for(const id of ['read','calculate','job','projectmode','kind','day'])el(id).disabled=false}
};
el('apiresponse').onchange=async()=>{
 const file=el('apiresponse').files?.[0];if(!file)return;
 try{
  if(scanning||busy)throw Error('Chờ lượt đang chạy hoàn tất.');
  if(!context)throw Error('Bấm Lấy danh sách vật thể trước khi mở tệp.');
  const raw=JSON.parse(await file.text()),parsed=FrameApiCount(raw,el('projectmode').value);
  const tab=await FrameApi.workTab(context?.tabId);if(tab?.id!==context.tabId)throw Error('Tab đã đổi. Đọc lại danh sách.');
  const page=await FrameApi.readPage(tab.id);if(page.record!==context.record||page.jobKey!==context.jobKey)throw Error('Số liệu đã đổi. Lấy danh sách lại.');
  if(page.expectedFrames&&parsed.frames!==page.expectedFrames)throw Error('Số frame trong JSON không khớp Record đang mở.');
  const rows=new Map(parsed.rows.map(r=>[r.id,r]));const matched=items.filter(id=>rows.has(id)||rows.has(displayId(id))).length;
  if(items.length&&!matched)throw Error('Không có ID nào khớp danh sách đang mở. Kiểm tra đúng file Response.');
  imported={raw,record:context.record,jobKey:context.jobKey,loadedAt:Date.now()};
  el('status').textContent='Đã mở tệp dữ liệu: '+parsed.frames+' khung, '+parsed.rows.length+' vật thể. Chọn vật thể đã làm rồi bấm Tính kết quả. Tệp này không tự cập nhật thay đổi trên công cụ.';
 }catch(e){imported=null;el('status').textContent=FrameMessages.error(e)}finally{el('apiresponse').value=''}
};
el('allobjects').onchange=()=>{selected=el('allobjects').checked?new Set(items):new Set();draw()};el('saveobjects').onclick=async()=>{if(!context)return el('status').textContent='Lấy danh sách vật thể trước.';if(el('day').value!==today())return el('status').textContent='Chỉ lưu lượt làm hiện tại cho hôm nay.';const key=identity();const state=await chrome.storage.local.get('objectSelections');const objectSelections=state.objectSelections||{};objectSelections[key]={date:el('day').value,job:el('job').value.trim(),record:context.record,kind:el('kind').value,origin:context.origin,ids:[...selected],calculation:'pending-checkvalidobject',updatedAt:new Date().toISOString()};await chrome.storage.local.set({objectSelections});el('status').textContent='Đã nhớ '+selected.size+' lựa chọn. Bấm Tính kết quả để tính sản lượng.'};
if(el('resetrecord'))el('resetrecord').onclick=async()=>{
 if(scanning||starting||busy)return;
 if(!context)return el('status').textContent='Bấm Lấy danh sách vật thể trước khi reset.';
 if(!confirm('Xóa lựa chọn và kết quả đã lưu của số liệu '+context.record+' để chọn & tính lại từ đầu?'))return;
 const job=el('job').value.trim(),projectMode=el('projectmode').value;
 const state=await chrome.storage.local.get(['records','objectSelections']);
 const records=(state.records||[]).filter(r=>!sameRecord(normalize(r),context,job,projectMode));
 const objectSelections=state.objectSelections||{};delete objectSelections[identity()];
 await chrome.storage.local.set({records,objectSelections});
 selected.clear();computed=[];history=[];draw();
 el('status').textContent='Đã reset số liệu '+context.record+'. Bạn có thể tích chọn lại vật thể và bấm Tính kết quả.';
};
let scanning=false,starting=false,runId=null;
el('calculate').onclick=async()=>{
 if(scanning||starting||busy)return;starting=true;let stopRequested=false;
 try{
  if(!context||!selected.size)return el('status').textContent='Lấy danh sách và chọn ít nhất một vật thể.';
  if(el('day').value!==today())return el('status').textContent='Chỉ kiểm tra sản lượng cho hôm nay.';
  let ctx={...context};const projectMode=el('projectmode').value,job=el('job').value.trim(),kind=el('kind').value,date=el('day').value;
  const saved=await chrome.storage.local.get('records');const known=alignSaved(saved.records||[]).filter(r=>sameRecord(r,ctx,job,projectMode)&&complete(r));
  const completed=known.filter(r=>r.date===date&&r.kind===kind);mergeComputed(completed.map(r=>({id:r.objectId,projectMode:r.projectMode,total:r.total,valid:r.valid,invalid:r.invalid})));
  const allSelected=[...selected],force=el('recheck').checked;
  const ids=allSelected;
  scanning=true;
  for(const id of ['read','calculate','saveobjects','job','kind','projectmode','day','allobjects','recheck'])el(id).disabled=true;
  el('objects').querySelectorAll('input').forEach(e=>e.disabled=true);el('stopscan').hidden=false;
  el('stopscan').onclick=async()=>{stopRequested=true;el('status').textContent='Đang dừng. Kết quả đã lưu được giữ nguyên.';await FrameApi.cancel(ctx).catch(()=>{})};
  const selectionState=await chrome.storage.local.get('objectSelections');const selectionMap=selectionState.objectSelections||{};
  selectionMap[identity()]={date,job,record:ctx.record,kind,origin:ctx.origin,ids:allSelected,updatedAt:new Date().toISOString()};await chrome.storage.local.set({objectSelections:selectionMap});
  el('status').textContent='Đang đối chiếu thay đổi của '+ids.length+' vật thể… Chỉ cập nhật kết quả có thay đổi.';
  if(stopRequested)throw Error('Đã dừng.');let api;
  const targetIds=[...new Set([...ids,...ids.map(id=>displayId(id))])];
  if(imported){const page=await FrameApi.readRecordMeta(ctx.tabId);if(page.record!==ctx.record||page.jobKey!==ctx.jobKey||imported.record!==ctx.record)throw Error('Record đã đổi. Nhập Response đúng Record.');api={...FrameApiCount(imported.raw,projectMode,targetIds),loadedAt:imported.loadedAt};ctx.sourceKind='imported_response';}
  else{const source=await FrameApi.inspect(ctx.tabId,ctx);if(stopRequested)throw Error('Đã dừng.');ctx={...source};context=ctx;api=await FrameApi.load(ctx,projectMode,targetIds);}if(stopRequested)throw Error('Đã dừng. Chưa lưu lượt tính mới.');
  const byId=new Map(api.rows.map(r=>[r.id,r])),results=[],failed=[];let reused=0;const oldById=new Map();for(const r of [...known].sort((a,b)=>String(a.updatedAt||'').localeCompare(String(b.updatedAt||''))))oldById.set(r.objectId,r);
  for(const id of ids){const row=byId.get(id)||(items.filter(x=>displayId(x)===displayId(id)).length===1?byId.get(displayId(id)):null);if(!row){failed.push('Vật thể '+displayId(id)+' không còn trong dữ liệu; hãy lấy danh sách lại');continue}if(row.unknown){failed.push('ID '+displayId(id)+' có '+row.unknown+' khung thiếu thuộc tính cần tính');continue}const old=oldById.get(id);if(!force&&old?.fingerprint&&old.fingerprint===row.fingerprint){reused++;continue}results.push({...row,id,previous:old})}
  const state=await chrome.storage.local.get('records');let records=state.records||[];
  // Absence is meaningful only after loading the complete validated snapshot.
  // Keep the historical day/kind for edits; do not credit yesterday's object again today.
  const present=new Set(api.presentIds||api.rows.map(r=>r.id));
  const deleted=known.filter(r=>!present.has(r.objectId)&&!present.has(r.objectDisplayId||r.objectId));
  const deletedIds=new Set(deleted.map(r=>r.objectId));
  records=records.filter(r=>!sameRecord(normalize(r),ctx,job,projectMode)||!deletedIds.has(alignSaved([r])[0].objectId));
  for(const r of results)records.push({date:r.previous?.date||date,worker:'Local',origin:ctx.origin,job,task:ctx.record+'/Object '+r.id,recordId:ctx.record,objectId:r.id,objectDisplayId:displayId(r.id),projectMode,frameNumbers:r.frameNumbers,fingerprint:r.fingerprint,kind:r.previous?.kind||kind,total:r.total,valid:r.valid,invalid:r.invalid,done:true,source:imported?'api_json':'api',apiSourceKind:ctx.sourceKind||'result_file',apiLoadedAt:new Date(api.loadedAt).toISOString(),updatedAt:new Date().toISOString()});
  records=FrameResults.dedupe(records);if(stopRequested)throw Error('Đã dừng. Chưa lưu lượt tính mới.');await chrome.storage.local.set({records});
  history=alignSaved(records).filter(r=>sameRecord(r,ctx,job,projectMode));
  computed=history.filter(r=>r.date===date&&r.kind===kind&&complete(r)).map(r=>({id:r.objectId,projectMode:r.projectMode,total:r.total,valid:r.valid,invalid:r.invalid}));draw();
  el('status').textContent='Đã cập nhật '+results.length+' vật thể; giữ nguyên '+reused+' vật thể không đổi; bỏ '+deletedIds.size+' vật thể đã xóa.'+(failed.length?' Chưa tính xong: '+failed.join('; '):' Kết quả ở bên dưới.');
 }catch(e){el('status').textContent=FrameMessages.error(e)}
 finally{scanning=false;starting=false;for(const id of ['read','calculate','saveobjects','job','kind','projectmode','day','allobjects','recheck'])el(id).disabled=false;el('objects').querySelectorAll('input').forEach(e=>e.disabled=false);el('stopscan').hidden=true}
};
for(const id of ['job','kind','projectmode','day'])el(id).addEventListener('input',reset);chrome.tabs.onUpdated.addListener((id,change)=>{if(context?.tabId===id&&(change.url||change.status==='loading')&&!scanning)el('status').textContent='Trang làm việc vừa thay đổi. Bấm Lấy danh sách vật thể để cập nhật. Kết quả đã lưu vẫn được giữ.'});chrome.storage.local.get(['activeJob','activeKind','activeProjectMode']).then(s=>{el('job').value=s.activeJob||'';el('kind').value=s.activeKind||'new';el('projectmode').value=s.activeProjectMode||(s.activeJob?.includes('泊车')?'parking':'driving');el('projectmode').dispatchEvent(new Event('input'))});})();
