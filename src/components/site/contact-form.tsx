"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { submitContact } from "@/app/[locale]/contact/action";

export function ContactForm() {
  const [state,action,pending]=useActionState(submitContact,"");
  const [fields,setFields]=useState({name:"",email:"",message:""});
  const t=useTranslations();
  return <form className="admin-form contact-form" action={action}>
    <p className="technical">{t("message")}</p>
    <label className="field">{t("name")}<input name="name" required maxLength={100} autoComplete="name" value={fields.name} onChange={event=>setFields({...fields,name:event.target.value})}/></label>
    <label className="field">{t("email")}<input name="email" type="email" required maxLength={254} autoComplete="email" value={fields.email} onChange={event=>setFields({...fields,email:event.target.value})}/></label>
    <label className="field">{t("message")}<textarea name="message" rows={5} minLength={10} maxLength={4000} required value={fields.message} onChange={event=>setFields({...fields,message:event.target.value})}/></label>
    <label hidden>Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
    <button className="site-button primary" type="submit" disabled={pending}>{t("send")}</button>
    {state && <p role="status">{t(state === "delivered" ? "delivered" : "failed")}</p>}
  </form>;
}
