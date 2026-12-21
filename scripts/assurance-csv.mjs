import assert from "node:assert/strict";

// The verifier and original-case finalizer must agree on quoted and multiline fields.
export function parseCsv(text){
 text=text.replace(/^\uFEFF/,'');const records=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
  else if(c===','&&!quoted){row.push(field);field='';}
  else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(Boolean))records.push(row);row=[];field='';}
  else field+=c;
 }
 assert(!quoted,'Unclosed CSV quote');if(field||row.length){row.push(field);records.push(row);}
 const header=records.shift();assert(header?.length,'CSV header required');assert(new Set(header).size===header.length,'Duplicate CSV column');
 assert(records.every(r=>r.length===header.length),'CSV row/header length mismatch');
 return {header,rows:records.map(r=>Object.fromEntries(header.map((key,i)=>[key,r[i]])))};
}
