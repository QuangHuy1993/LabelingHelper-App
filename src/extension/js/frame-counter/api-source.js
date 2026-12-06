// Pure request decoding, shared by page capture and the extension observer.
globalThis.FrameApiSource={
 decode(url,method,body){
  const endpoint=new URL(url);if(!endpoint.pathname.replace(/\/$/,'').endsWith('/lidar/get_result'))return null;
  let payload={};
  if(typeof body==='string'&&body.trim()){try{payload=JSON.parse(body)}catch{payload=Object.fromEntries(new URLSearchParams(body))}}
  if(!payload||typeof payload!=='object')return null;
  const resultUrl=payload.resultUrl||endpoint.searchParams.get('resultUrl');if(typeof resultUrl!=='string'||!resultUrl)return null;
  const result=new URL(resultUrl,endpoint);let record=payload.recordId??result.searchParams.get('recordId');
  if(record===null||record===undefined||!/^\d+$/.test(String(record))){
   const filename=result.searchParams.get('fileName')||decodeURIComponent(result.pathname);
   // Support arbitrary stage names: .36.LAB., .36.LABEL., .36.QA_RW., etc.
   const matches=[...filename.matchAll(/\.(\d+)\.[A-Za-z][A-Za-z0-9_-]*\./g)];
   record=matches.length===1?matches[0][1]:null;
  }
  const prevLabel=result.pathname.replace(/\/$/,'').endsWith('/prev_label');
  const dataset=prevLabel?result.searchParams.get('uuid'):null;
  const name=prevLabel?result.searchParams.get('name'):null;
  const prefix=dataset?'prev_label_'+dataset+'_':'';
  const dataIndex=prefix&&name?.startsWith(prefix)?name.slice(prefix.length).match(/^(\d+)_/)?.[1]||null:null;
  return {resultUrl,record:record===null?null:String(record),method:String(method).toUpperCase(),kind:prevLabel?'prev_label':'result_file',dataset,dataIndex};
 }
};
