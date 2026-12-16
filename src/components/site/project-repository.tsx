import {ArrowUpRight,Code2} from "lucide-react";
import {getTranslations} from "next-intl/server";
import {readPublicGitHubRepo} from "@/lib/public-github-repo";

export function RepoLink({url,name,title}:{url:string;name:string;title:string}) {
  return <div className="product-repo"><Code2 aria-hidden size={21}/><div>
    <h2>{title}</h2><a href={url} target="_blank" rel="noopener noreferrer">{name} <ArrowUpRight size={14} aria-hidden/></a>
  </div></div>;
}

export async function PublicProjectRepository({url,name,locale}:{url:string;name:string;locale:string}) {
  const [data,t]=await Promise.all([readPublicGitHubRepo(url),getTranslations({locale,namespace:"product"})]);
  if (!data) return <RepoLink url={url} name={name} title={t("repository")}/>;
  const number=new Intl.NumberFormat(locale);
  return <div className="product-repo"><Code2 aria-hidden size={21}/><div className="product-stack">
    <div><h2>{t("repository")}</h2>
      <a href={url} target="_blank" rel="noopener noreferrer">{name} <ArrowUpRight size={14} aria-hidden/></a>
      {data.description && <p dir="auto">{data.description}</p>}
    </div>
    <ul className="tags">
      <li>{t("stars",{value:number.format(data.stargazers_count)})}</li>
      <li>{t("forks",{value:number.format(data.forks_count)})}</li>
      {data.language && <li>{data.language}</li>}
      {data.license?.spdx_id && data.license.spdx_id!=="NOASSERTION" && <li>{data.license.spdx_id}</li>}
      {data.pushed_at && <li><time dateTime={data.pushed_at}>{t("updated",{date:new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(data.pushed_at))})}</time></li>}
    </ul>
  </div></div>;
}
