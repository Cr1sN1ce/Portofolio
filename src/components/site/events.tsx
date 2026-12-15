"use client";
import {useEffect} from "react";
export function Events({id}:{id:string}){
 useEffect(()=>{
 if(navigator.doNotTrack==="1")return;
 const track=(kind:string,target=id)=>void fetch("/api/events",{method:"POST",credentials:"omit",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({kind,id:target})}).catch(()=>{});
 const click=(e:MouseEvent)=>{const link=e.target instanceof Element?e.target.closest<HTMLAnchorElement>("a[data-event]"):null;if(link?.dataset.event)track(link.dataset.event)};
 const toggle=(e:Event)=>{if(e.target instanceof HTMLDetailsElement&&e.target.open&&e.target.dataset.release)track("release",e.target.dataset.release)};
 track("view");document.addEventListener("click",click);document.addEventListener("toggle",toggle,true);
 return()=>{document.removeEventListener("click",click);document.removeEventListener("toggle",toggle,true)}
 },[id]);
 return null
}
