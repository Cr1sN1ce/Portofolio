"use client";
import {useState} from "react";
import {Button} from "@/components/ui/button";
import {placement,type Placement} from "@/lib/placements";
import {saveLinks} from "@/app/admin/manage";
import {toast} from "sonner";
export function LinksEditor({initial}:{initial:Placement[]}){
 const [rows,set]=useState(initial),[busy,lock]=useState(false);
 function change(i:number,p:Partial<Placement>){set(rows.map((r,j)=>j===i?{...r,...p}:r))}
 function move(i:number,to:number){
 if(!Number.isInteger(i)||i<0||i>=rows.length||to<0||to>=rows.length)return;
 const list=[...rows];list.splice(to,0,...list.splice(i,1));set(list)
 }
 return <fieldset className="grid gap-3" disabled={busy}>{rows.map((r,i)=><article key={i} className="sheet grid gap-3" draggable onDragStart={e=>e.dataTransfer.setData("application/x-studio",String(i))} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(parseInt(e.dataTransfer.getData("application/x-studio")),i)}}>
 <div className="admin-grid"><select aria-label="Платформа" value={r.platform} onChange={e=>change(i,{platform:e.target.value as Placement["platform"]})}>{["github","telegram","linkedin","website","email","documentation","other"].map((k,j)=><option value={k} key={k}>{["GitHub","Telegram","LinkedIn","Сайт","Email","Документация","Другое"][j]}</option>)}</select>
 <input aria-label="Подпись" placeholder="Подпись" value={r.label} onChange={e=>change(i,{label:e.target.value})}/><input aria-label="Адрес" placeholder="Адрес" value={r.url} onChange={e=>change(i,{url:e.target.value})}/></div>
 {!placement.safeParse(r).success&&<span role="alert">Укажите подпись и допустимый адрес для выбранной платформы.</span>}
 <div className="actions">{(["home","contact","footer"] as const).map((k,j)=><label key={k}><input type="checkbox" checked={r.places.includes(k)} onChange={e=>change(i,{places:e.target.checked?[...r.places,k]:r.places.filter(p=>p!==k)})}/> {["Главная","Контакты","Подвал"][j]}</label>)}
 <label><input type="checkbox" checked={r.visible} onChange={e=>change(i,{visible:e.target.checked})}/> Видна</label>
 <Button variant="outline" disabled={!i} onClick={()=>move(i,i-1)}>Выше</Button><Button variant="outline" disabled={i===rows.length-1} onClick={()=>move(i,i+1)}>Ниже</Button><Button variant="outline" onClick={()=>{if(confirm("Удалить ссылку после сохранения?"))set(rows.filter((_,j)=>j!==i))}}>Убрать</Button></div></article>)}
 <div className="actions"><Button disabled={rows.length>=24} variant="outline" onClick={()=>set([...rows,{label:"",platform:"website",url:"",places:["contact"],visible:false}])}>Добавить ссылку</Button>
 <Button disabled={rows.some(r=>!placement.safeParse(r).success)} onClick={async()=>{lock(true);try{if(await saveLinks(rows))toast.success("Сохранено");else toast.error("Не удалось сохранить")}finally{lock(false)}}}>Сохранить</Button></div></fieldset>
}
