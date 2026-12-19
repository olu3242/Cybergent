// Opaque references belong in operational metadata; reusable credentials never do.
export function safeOperationalMetadata(value:unknown):boolean {
  let nodes=0;
  const walk=(item:unknown,depth:number):boolean=>{
    if(++nodes>4096||depth>20)return false;
    if(typeof item==="string")return item.length<=16000&&!/(?:Bearer\s+\S+|cg_live_[a-z0-9]+_[A-Za-z0-9_-]+|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/i.test(item);
    if(item===null||typeof item==="boolean")return true;
    if(typeof item==="number")return Number.isFinite(item);
    if(Array.isArray(item))return item.every(v=>walk(v,depth+1));
    if(item&&typeof item==="object")return Object.entries(item).every(([key,v])=>
      !/^(?:password|passwd|secret|client_secret|api[_-]?key|access[_-]?token|refresh[_-]?token|private[_-]?key|authorization|__proto__|constructor|prototype)$/i.test(key)&&walk(v,depth+1));
    return false;
  };
  return walk(value,0);
}

/** Bound actual streamed bytes, including when Content-Length is absent or false. */
export async function boundedJson(req:Request,maxBytes=131072):Promise<unknown> {
  const reader=req.body?.getReader();if(!reader)return null;
  const chunks:Uint8Array[]=[];let bytes=0;
  try{
    for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.length;
      if(bytes>maxBytes){await reader.cancel();return null;}chunks.push(part.value);}
    const all=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length;}
    return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(all));
  }catch{return null;}finally{reader.releaseLock();}
}
