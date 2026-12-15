"use client";
import {useState,useRef,useEffect} from "react";
import {useDropzone} from "react-dropzone";
import {useRouter} from "next/navigation";
import {discardMediaUpload} from "@/app/admin/media-actions";
import {transferMedia,type Transfer} from "@/lib/media-transfer";
import {uploadLimit,uploadType} from "@/lib/media-upload";
import {Button} from "@/components/ui/button";
type Job={file:File;transfer:Transfer;state:"queued"|"active"|"error"|"done"|"cancel"|"paused";status:string;bytes:number;speed:number;locked?:boolean};
export function UploadQueue({installers=false}:{installers?:boolean}){
 const jobs=useRef<Job[]>([]),active=useRef<AbortController|null>(null),[rows,set]=useState<Job[]>([]),[notice,message]=useState(""),router=useRouter();
 const render=()=>set(jobs.current.map(x=>({...x})));
 useEffect(()=>()=>{active.current?.abort();jobs.current=[]},[]);
 async function run(){
  if(active.current)return;
  const job=jobs.current.find(x=>x.state==="queued");
  if(!job){router.refresh();return}
  const controller=new AbortController();active.current=controller;
  job.state="active";job.status="Подготовка";render();
  try{
   await transferMedia(job.file,job.transfer,controller,{setStatus:s=>{job.status=s;render()},setTransfer:v=>{Object.assign(job,v);render()},onFinalizing:()=>{job.locked=true;render()}});
   job.state="done";job.bytes=job.file.size;job.status="Готово";
  }catch{
   job.state="error";job.status="Ошибка загрузки";
   if(controller.signal.reason==="pause"){job.state="paused";job.status="На паузе"}else if(controller.signal.aborted){const r=await discardMediaUpload(job.transfer.id).catch(()=>null);if(r?.success){job.state="cancel";job.status="Отменено"}else job.status="Отмена не подтверждена"}
  }finally{job.locked=false;active.current=null;render();if(jobs.current.length)void run()}
 }
 const drop=useDropzone({maxSize:uploadLimit,minSize:1,onDrop(files,bad){
  const valid=files.filter(f=>{const type=uploadType(f.name);return type&&(!installers||type.kind==="installer")});
  message(bad.length||valid.length!==files.length?"Некоторые файлы отклонены. Проверьте формат и размер.":"");
  for(const file of valid)jobs.current.push({file,transfer:{id:crypto.randomUUID(),completed:new Set()},state:"queued",status:"В очереди",bytes:0,speed:0});
  render();void run()
 }});
 const mib=(n:number)=>(n/1048576).toFixed(2);
 return <div className="grid gap-3"><div {...drop.getRootProps({className:"dropzone"})}><input {...drop.getInputProps()}/><strong>Выберите или перетащите {installers?"установщики":"файлы"}</strong><p className="sub">До 200 МиБ на файл · SHA-256</p></div>
 {notice&&<p role="alert">{notice}</p>}
 {!!rows.length&&<progress className="w-full" aria-label="Общий прогресс" value={rows.reduce((n,j)=>n+j.bytes,0)} max={rows.reduce((n,j)=>n+j.file.size,0)}/>}
 {rows.map((job,i)=><div className="sheet" key={job.transfer.id}><b>{job.file.name}</b> · {mib(job.file.size)} МиБ · {job.status}
 <progress className="block" aria-label={job.file.name} max={job.file.size} value={job.bytes}/>
 {job.state==="active"&&job.speed>0&&!job.locked&&<span>{mib(job.speed)} МиБ/с · ≈ {Math.ceil((job.file.size-job.bytes)/job.speed)} с</span>}
 {(job.state==="error"||job.state==="paused")&&<Button onClick={()=>{jobs.current[i].state="queued";render();void run()}}>{job.state==="paused"?"Продолжить":"Повторить"}</Button>}
 {job.state==="active"&&!job.locked&&<Button variant="outline" onClick={()=>active.current?.abort("pause")}>Пауза</Button>}
 {job.state==="active"&&!job.locked&&<Button onClick={()=>active.current?.abort()}>Отменить</Button>}
 {job.state==="queued"&&<Button onClick={()=>{jobs.current[i].state="cancel";jobs.current[i].status="Отменено";render()}}>Убрать</Button>}</div>)}</div>
}
