import Link from "next/link";
import {getTranslations} from "next-intl/server";
import {getFormText} from "@/app/admin/form-messages";
import {requireOwner} from "@/lib/supabase/owner";
import {preferences} from "@/app/admin/preferences";
import {Button} from "@/components/ui/button";
import {deleteMessage,updateMessageStatus} from "@/app/admin/content-actions";
import {dispatchFeedbackMessage,requestFeedbackRecipientCode,verifyFeedbackRecipientCode} from "@/app/admin/feedback-actions";
import {deliveryStates,feedbackChannels,feedbackKinds,feedbackPlatformNames,feedbackPlatforms} from "@/lib/project-feedback";
import {feedbackCopy} from "@/lib/project-feedback-messages";
import {feedbackEndDate,feedbackInboxUrl,parseFeedbackFilters} from "@/lib/project-feedback-filters";
import {feedbackChannelSettings} from "@/lib/project-feedback-worker";

type Status="new"|"read"|"archived";
type Row={id:string;name:string|null;email:string|null;body:string;received_at:string;status:Status;
  project_slug?:string;feedback_subject?:string;feedback_kind?:typeof feedbackKinds[number];
  feedback_version?:string|null;feedback_os?:typeof feedbackPlatforms[number]|null};
type Delivery={message_id:string;channel:typeof feedbackChannels[number];state:typeof deliveryStates[number];attempts:number;next_attempt_at:string};

export async function ProjectFeedbackInbox({query,owner}:{
  query:Record<string,string|string[]|undefined>;
  owner:Awaited<ReturnType<typeof requireOwner>>;
}) {
  const {locale}=await preferences();
  const [product,tr,settings]=await Promise.all([getTranslations({locale,namespace:"product"}),getFormText(),feedbackChannelSettings()]);
  const copy=feedbackCopy(locale);
  const statuses={new:tr("m0"),read:tr("m1"),archived:tr("m2"),all:copy.inboxAll};
  const view=parseFeedbackFilters(query);
  const deliveryAvailability=Object.fromEntries(settings.map(c=>[c.channel,c.status]));
  const fetched=await owner.rpc("filter_project_feedback_inbox",{
    inbox_status:view.inbox,target_project:view.project??null,target_kind:view.kind??null,target_os:view.os??null,
    target_version:view.version??null,target_channel:view.channel??null,target_delivery_state:view.state??null,
    delivery_availability:deliveryAvailability,received_from:view.from?view.from+"T00:00:00.000Z":null,
    received_through:view.to?feedbackEndDate(view.to):null,search_text:view.q??null,at_page:view.page,
  }).select("id,name,email,body,received_at,status,project_slug,feedback_subject,feedback_kind,feedback_version,feedback_os");
  let data:Row[]=[];
  let advanced=!fetched.error;
  if (fetched.error) {
    // Show basic legacy inbox before 019 (or if PostgREST hasn't reloaded its schema).
    const base=owner.from("contact_messages").select("id,name,email,body,received_at,status").order("received_at",{ascending:false}).order("id").range((view.page-1)*30,view.page*30);
    const legacy=await (view.inbox==="all"?base:base.eq("status",view.inbox));
    if (legacy.error) throw new Error(tr("m3"));
    data=legacy.data as Row[];
    advanced=false;
  } else {data=fetched.data as Row[];}
  const shown=data.slice(0,30);
  const deliveries=advanced && shown.length ? await owner.from("project_feedback_delivery")
    .select("message_id,channel,state,attempts,next_attempt_at").in("message_id",shown.map(row=>row.id)) : undefined;
  if (deliveries?.error) advanced=false;
  const queue=(deliveries?.data??[]) as Delivery[];
  const displayState=(state:Delivery["state"])=>state==="disabled"||state==="not_configured"||state==="verification_required"?copy[state]:product(`delivery.${state}`);
  const displayOs=(os:typeof feedbackPlatforms[number])=>os==="other"?copy.other:feedbackPlatformNames[os];
  const channelName=(channel:"telegram"|"email")=>channel==="telegram"?"Telegram":"Email";
  const foundResult=query.feedbackResult;
  const outcome=foundResult==="code_sent"||foundResult==="verified"||foundResult==="no_claim"||foundResult==="action_failed"||
    foundResult==="action_unknown"||foundResult==="action_sent"||foundResult==="bad_code"||foundResult==="unavailable"?copy[foundResult]:null;

  return <>
    <h2 id="inbox">{tr("m19")}</h2>
    {outcome&&<p role="status">{outcome}</p>}
    <nav className="actions" aria-label={tr("m20")}>
      {Object.entries(statuses).map(([key,label])=><Link className="site-button secondary" key={key}
        aria-current={key===view.inbox?"page":undefined} href={feedbackInboxUrl(view,{inbox:key as keyof typeof statuses,page:1})}>{label}</Link>)}
    </nav>
    {advanced&&<form className="admin-form" action="/studio#inbox" method="get">
      <input type="hidden" name="inbox" value={view.inbox}/>
      <div className="admin-grid">
        <label className="field">{copy.search}<input type="search" name="find" defaultValue={view.q} maxLength={100}/></label>
        <label className="field">{copy.project}<input name="project" defaultValue={view.project} maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*"/></label>
        <label className="field">{copy.category}<select name="kind" defaultValue={view.kind??""}><option value="">{copy.any}</option>
          {feedbackKinds.map(value=><option key={value} value={value}>{product(`feedbackType.${value}`)}</option>)}</select></label>
        <label className="field">{copy.version}<input name="version" defaultValue={view.version} maxLength={200}/></label>
        <label className="field">{copy.os}<select name="os" defaultValue={view.os??""}><option value="">{copy.any}</option>
          {feedbackPlatforms.map(value=><option key={value} value={value}>{displayOs(value)}</option>)}</select></label>
        <label className="field">{copy.channel}<select name="channel" defaultValue={view.channel??""}><option value="">{copy.any}</option>
          {feedbackChannels.map(value=><option key={value} value={value}>{channelName(value)}</option>)}</select></label>
        <label className="field">{copy.state}<select name="delivery" defaultValue={view.state??""}><option value="">{copy.any}</option>
          {deliveryStates.map(value=><option key={value} value={value}>{displayState(value)}</option>)}</select></label>
        <label className="field">{copy.fromDate}<input type="date" name="from" defaultValue={view.from}/></label>
        <label className="field">{copy.toDate}<input type="date" name="to" defaultValue={view.to}/></label>
      </div>
      <div className="actions"><Button type="submit" variant="outline">{copy.filter}</Button>
        <Link className="site-button secondary" href="/studio#inbox">{copy.clear}</Link></div>
    </form>}
    <details className="admin-editor-row">
      <summary>{copy.settings}</summary>
      <p>{copy.confirmInfo}</p>
      {settings.map(item=><fieldset className="field" key={item.channel}>
        <legend>{channelName(item.channel)}</legend>
        <p>{copy[item.status]}{item.recipient&&` · ${item.recipient}`}</p>
        {advanced&&item.status==="verification_required"&&<>
          <form className="actions" action={requestFeedbackRecipientCode}>
            <input type="hidden" name="channel" value={item.channel}/>
            <label><input type="checkbox" name="authorize" value="yes" required/> {copy.acknowledge}</label>
            <Button type="submit" variant="outline">{copy.requestCode}</Button>
          </form>
          <form className="actions" action={verifyFeedbackRecipientCode}>
            <input type="hidden" name="channel" value={item.channel}/>
            <label className="field">{copy.code}<input name="code" autoComplete="one-time-code" inputMode="numeric" minLength={8} maxLength={8} pattern="[0-9]{8}" required/></label>
            <Button type="submit" variant="outline">{copy.confirm}</Button>
          </form>
        </>}
      </fieldset>)}
    </details>
    {query.inboxError&&<p role="alert">{tr("m21")}</p>}
    {!shown.length&&<p>{tr("m22")}</p>}
    {shown.map(message=><details className="admin-editor-row" key={message.id}>
      <summary>{message.feedback_subject??message.name??product("feedback")} · {message.received_at.slice(0,10)}</summary>
      {message.project_slug&&<p><strong>{product("feedback")}</strong> · {message.project_slug}{message.feedback_kind&&" · "+product(`feedbackType.${message.feedback_kind}`)}</p>}
      {message.feedback_version&&<p>{copy.version}: {message.feedback_version}</p>}
      {message.feedback_os&&<p>{copy.os}: {displayOs(message.feedback_os)}</p>}
      {queue.filter(row=>row.message_id===message.id).map(row=>{
        const configured=settings.find(item=>item.channel===row.channel)?.status;
        const effective=(row.state==="pending"||row.state==="failed")&&configured&&configured!=="ready"?configured:row.state;
        return <div className="actions" key={row.channel}>
          <p>{channelName(row.channel)}: {displayState(effective)} ({row.attempts})</p>
          {row.state==="unknown"&&<small>{copy.checkBeforeRetry}</small>}
          {configured==="ready"&&(row.state==="pending"||row.state==="failed")&&row.attempts<5&&
            (Date.parse(row.next_attempt_at)<=Date.now()
              ? <form action={dispatchFeedbackMessage.bind(null,message.id,feedbackInboxUrl(view))}>
                <Button type="submit" name="channel" value={row.channel} variant="outline">{row.state==="pending"?copy.sendNow:copy.retry}</Button>
                </form>
              : <small>{copy.pending_help}</small>)}
        </div>;
      })}
      {message.email&&<p>{message.email}</p>}
      <p className="prose-text">{message.body}</p>
      <form className="actions" action={updateMessageStatus.bind(null,message.id)}>
        {message.status!=="read"&&<Button type="submit" name="status" value="read" variant="outline">{tr("m23")}</Button>}
        {message.status!=="new"&&<Button type="submit" name="status" value="new" variant="outline">{tr("m24")}</Button>}
        {message.status!=="archived"&&<Button type="submit" name="status" value="archived" variant="outline">{tr("m25")}</Button>}
      </form>
      {message.status==="archived"&&<details><summary>{tr("m26")}</summary><form action={deleteMessage.bind(null,message.id)}>
        <input type="hidden" name="confirm" value="delete"/><Button type="submit" variant="destructive">{tr("m27")}</Button>
      </form></details>}
    </details>)}
    {(view.page>1||data.length>30)&&<nav className="actions" aria-label={copy.results}>
      {view.page>1&&<Link className="site-button secondary" href={feedbackInboxUrl(view,{page:view.page-1})}>{copy.newer}</Link>}
      {data.length>30&&view.page<999&&<Link className="site-button secondary" href={feedbackInboxUrl(view,{page:view.page+1})}>{copy.older}</Link>}
    </nav>}
  </>;
}
