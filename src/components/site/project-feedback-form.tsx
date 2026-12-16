"use client";

import {useActionState, useState} from "react";
import {useLocale,useTranslations} from "next-intl";
import {submitProjectFeedback} from "@/app/[locale]/projects/[slug]/feedback-action";
import {feedbackKinds,feedbackPlatforms,feedbackPlatformNames} from "@/lib/project-feedback";

import {feedbackCopy} from "@/lib/project-feedback-messages";

export function ProjectFeedbackForm({slug,versions=[]}: {slug:string;versions?:readonly string[]}) {
  const t=useTranslations();
  const copy=feedbackCopy(useLocale());
  const published=[...new Set(versions)].filter(v=>v.trim() && v.length<=200);
  const [state,action,pending]=useActionState(submitProjectFeedback.bind(null,slug),"");
  const [key, setKey] = useState("");
  const [draft,setDraft]=useState({name:"",email:"",subject:"",message:"",kind:"idea",appVersion:"",appOS:""});
  if (state==="delivered") return <p role="status">{t("product.feedbackSaved")}</p>;
  return <form className="admin-form contact-form" action={action} onSubmitCapture={event=>{
    const field=event.currentTarget.elements.namedItem("requestKey") as HTMLInputElement | null;
    if (field && !field.value) { const id=crypto.randomUUID(); field.value=id; setKey(id); }
  }}>
    <p>{t("product.feedbackPrivacy")}</p>
    <input type="hidden" name="requestKey" defaultValue={key}/>
    <label className="field">{t("type")}<select name="kind" value={draft.kind} onChange={e=>setDraft({...draft,kind:e.target.value})}>{feedbackKinds.map(kind=><option key={kind} value={kind}>{t(`product.feedbackType.${kind}`)}</option>)}</select></label>
    {!!published.length && <label className="field">{copy.version}<select name="appVersion" value={draft.appVersion} onChange={e=>setDraft({...draft,appVersion:e.target.value})}><option value="">{copy.unselected}</option>{published.map(version=><option key={version} value={version}>{version}</option>)}</select></label>}
    <label className="field">{copy.os}<select name="appOS" value={draft.appOS} onChange={e=>setDraft({...draft,appOS:e.target.value})}><option value="">{copy.unselected}</option>{feedbackPlatforms.map(os=><option key={os} value={os}>{os==="other"?copy.other:feedbackPlatformNames[os]}</option>)}</select></label>
    <label className="field">{t("name")}<input name="name" maxLength={100} autoComplete="name" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
    <label className="field">{t("email")}<input name="email" type="email" maxLength={254} autoComplete="email" value={draft.email} onChange={e=>setDraft({...draft,email:e.target.value})}/></label>
    <label className="field">{t("product.subject")}<input name="subject" required minLength={3} maxLength={120} value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value})}/></label>
    <label className="field">{t("message")}<textarea name="message" rows={5} required minLength={10} maxLength={4000} value={draft.message} onChange={e=>setDraft({...draft,message:e.target.value})}/></label>
    <label hidden>Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
    <button className="site-button primary" disabled={pending} type="submit">{t("send")}</button>
    {state && <p role="alert">{t("failed")}</p>}
  </form>;
}
