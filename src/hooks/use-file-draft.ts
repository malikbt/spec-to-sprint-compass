import { useEffect, useRef, useState } from "react";
const DB="dayday-file-drafts";
function openDb():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const request=indexedDB.open(DB,1);request.onupgradeneeded=()=>request.result.createObjectStore("files");request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
export function useFileDraft(key:string){
 const [files,setFiles]=useState<File[]>([]);const latest=useRef<File[]>([]);
 useEffect(()=>{let alive=true;openDb().then(db=>{const r=db.transaction("files").objectStore("files").get(key);r.onsuccess=()=>{if(alive&&Array.isArray(r.result)){setFiles(r.result);latest.current=r.result;}db.close();};r.onerror=()=>db.close();}).catch(()=>{});return()=>{alive=false;};},[key]);
 function update(next:File[]){setFiles(next);latest.current=next;void openDb().then(db=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").put(next,key);tx.oncomplete=()=>db.close();tx.onerror=()=>db.close();}).catch(()=>{});}
 return {files,update,clear:()=>update([])};
}
export function clearFileDrafts(){if(typeof indexedDB!=="undefined")indexedDB.deleteDatabase(DB);}
