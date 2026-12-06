globalThis.FrameApiCount=function(root,projectMode='driving',targetIds=null){
 if(root?.code!==undefined&&root.code!==0)throw Error('API trả code lỗi. Không lưu kết quả.');
 const frames=root?.data?.frames;if(!Array.isArray(frames))throw Error('Response không có data.frames[].items[] như mẫu API.');
 if(!frames.length)throw Error('API chưa có frame. Lưu dữ liệu và tải lại trang.');
 const targetSet=targetIds?new Set(Array.from(targetIds,id=>String(id).trim()).filter(Boolean)):null;
 const signatures=new Map();
 const fingerprint=entries=>{let a=2166136261,b=3339675911;const text=entries.sort((x,y)=>x[0].localeCompare(y[0])).map(e=>JSON.stringify(e)).join('\n');for(let i=0;i<text.length;i++){const n=text.charCodeAt(i);a=Math.imul(a^n,16777619);b=Math.imul(b^n,2246822519)}return 'v2:'+text.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16)};
 const rows=new Map(),seen=new Map(),frameKeys=new Set(),presentIds=new Set();let empty=0,duplicates=0;
 const scalar=(value,label)=>{if(!['string','number'].includes(typeof value)||String(value).trim()===''||(typeof value==='number'&&!Number.isSafeInteger(value)))throw Error(label+' bị thiếu/không hợp lệ');return String(value).trim()};
 for(const frame of frames){
  const frameId=scalar(frame?.frameId,'frameId');if(frameKeys.has(frameId))throw Error('API trả lặp frameId '+frameId+'. Chưa xác nhận được dữ liệu đầy đủ.');frameKeys.add(frameId);
  if(!Array.isArray(frame.items))throw Error('Frame '+frameId+' thiếu mảng items.');
  for(const item of frame.items){
   if(item?.isEmpty===true){empty++;continue}
   const id=scalar(item?.id,'ID vật thể');
   presentIds.add(id);
   if(targetSet&&!targetSet.has(id))continue;
   let labels=item.labels,valid='',occlusion='',parseError=false;
   if(projectMode!=='parking'){
    try{if(typeof labels==='string')labels=JSON.parse(labels);if(labels&&typeof labels==='object'&&!Array.isArray(labels)){valid=labels.valid;occlusion=labels.occlusion}}catch{parseError=true}
   }
   const category=typeof item.category==='string'||typeof item.category==='number'?String(item.category):'Vật thể khác';
   const key=frameId+'\0'+id,signature=valid+'\0'+occlusion+'\0'+parseError+'\0'+category;
   if(seen.has(key)){if(seen.get(key)!==signature)throw Error('API có dữ liệu mâu thuẫn cho ID '+id+' trong cùng frame '+frameId);duplicates++;continue}seen.set(key,signature);
   if(!rows.has(id))rows.set(id,{id,category,total:0,valid:projectMode==='parking'?null:0,invalid:projectMode==='parking'?null:0,unknown:0,frameNumbers:[]});
   if(!signatures.has(id))signatures.set(id,[]);
   signatures.get(id).push(projectMode==='parking'?[frameId,category]:[frameId,category,valid,occlusion,parseError]);
   const row=rows.get(id);if(row.category!==category)row.category='Nhiều loại';row.total++;row.frameNumbers.push(frameId);
   if(projectMode==='parking')continue;
   if(parseError||!['yes','no'].includes(valid)||(valid==='no'&&(!occlusion||typeof occlusion!=='string')))row.unknown++;
   else if(valid==='no'&&occlusion==='heavily occluded')row.invalid++;
   else row.valid++;
  }
 }
 for(const row of rows.values())row.fingerprint=fingerprint(signatures.get(row.id));
 return {frames:frames.length,rows:[...rows.values()],presentIds:[...presentIds],empty,duplicates};
};
