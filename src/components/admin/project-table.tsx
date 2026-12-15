"use client";
import { useState } from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {bulkProjects} from "@/app/admin/bulk";
import {Button} from "@/components/ui/button";
import {Box} from "lucide-react";
type Row={id:string;slug:string;title:string;publication_status:string;lifecycle:string;updated_at:string;position:number;category:string;version:string;count:number;platforms:string};
export function ProjectTable({data}:{data:Row[]}){
 const [term,search]=useState(""),[filter,choose]=useState(""),[selected,select]=useState<string[]>([]),[page,go]=useState(0),[result,report]=useState(""),[busy,pending]=useState(false);
 const router=useRouter();
 const status=(p:Row)=>p.lifecycle==="archived"?"Архив":p.publication_status==="published"?"Опубликован":"Черновик";
 const filtered=data.filter(p=>(!filter||status(p)===filter)&&[p.title,p.slug,p.category].join(" ").toLowerCase().includes(term.toLowerCase()));
 const entries=data.filter(p=>selected.includes(p.id));
 async function apply(op:"archive"|"draft"|"order"){
 if(!confirm("Применить действие к проектам ("+entries.length+")?"))return;
 pending(true);
 try{const errors=await bulkProjects(entries.map(({id,updated_at})=>({id,updated_at})),op);
 report(errors.length?"Не изменены: "+entries.filter(p=>errors.includes(p.id)).map(p=>p.slug).join(", "):"Сохранено: "+entries.length);
 select([]);router.refresh()}finally{pending(false)}
 }
 return <><div className="actions"><input type="search" placeholder="Название или категория" aria-label="Поиск проектов" value={term} onChange={e=>{search(e.target.value);go(0)}}/>
 <select aria-label="Статус" value={filter} onChange={e=>{choose(e.target.value);go(0)}}><option value="">Все статусы</option>{["Черновик","Опубликован","Архив"].map(f=><option key={f}>{f}</option>)}</select><span>{filtered.length} проектов</span></div>
 {!!entries.length&&<div className="actions"><b>Выбрано {entries.length}</b><Button disabled={busy} onClick={()=>apply("draft")}>В черновики</Button><Button disabled={busy} onClick={()=>apply("archive")}>В архив</Button><Button disabled={busy} onClick={()=>apply("order")}>Пронумеровать с 1</Button><a download="projects.json" href={"data:application/json;charset=utf-8,"+encodeURIComponent(JSON.stringify(entries,null,2))}>Экспорт JSON</a></div>}
 <p role="status" hidden={!result}>{result}</p>
 <div className="table-scroll"><table className="admin-table projects"><thead><tr>{["Выбор","Проект","Категория","Статус","Версия","Связи","Обновлён","Действия"].map(k=><th key={k}>{k}</th>)}</tr></thead>
 <tbody>{filtered.slice(page*12,page*12+12).map(p=><tr key={p.id}>
 <td><input type="checkbox" aria-label={p.slug} checked={selected.includes(p.id)} onChange={e=>select(e.target.checked?[...selected,p.id]:selected.filter(id=>id!==p.id))}/></td>
 <td><Link href={"/studio/projects/"+p.id}><Box className="inline" size={15}/> {p.title}</Link><div className="sub">{p.slug}</div></td>
 <td data-name="Категория">{p.category}</td><td data-name="Статус">{status(p)}</td><td data-name="Релизы"><span>{p.version||"—"} · {p.count}</span></td><td data-name="Связи">{p.platforms||"—"}</td><td data-name="Обновлён"><time>{p.updated_at.slice(0,10)}</time></td>
 <td><details><summary>Ещё</summary><Link href={"/studio/projects/"+p.id+"/preview"}>Просмотр</Link><br/><Link href={"/studio/projects/new?copy="+p.id}>Копировать</Link><br/><Link href={"/studio/releases?project="+p.id}>Релиз</Link></details></td></tr>)}</tbody></table></div>
 {!filtered.length&&<p>Проекты не найдены.</p>}<div className="actions"><Button disabled={!page} variant="outline" onClick={()=>go(page-1)}>Назад</Button>{page+1} / {Math.max(1,Math.ceil(filtered.length/12))}<Button variant="outline" disabled={(page+1)*12>=filtered.length} onClick={()=>go(page+1)}>Далее</Button></div></>
}
