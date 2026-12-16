import {ArrowUpRight,Code2,Globe2,Layers3,Shield,Sparkles,Zap} from "lucide-react";
import type {ReactNode} from "react";
import {featureIcons,type ProjectStructuredContent} from "@/lib/project-content";
import {projectContentCopy} from "@/lib/project-content-copy";
import {safeUrl} from "@/lib/urls";

const icons = {sparkles:Sparkles,shield:Shield,code:Code2,zap:Zap,layers:Layers3,globe:Globe2};
type Props = {locale:string; heading:string; children?:ReactNode};

export function KeyFeatureList({locale,heading,features,children}:Props & {features:NonNullable<ProjectStructuredContent["keyFeatures"]>}) {
  const copy=projectContentCopy(locale);
  return <div className="product-stack">
    <h2>{heading}</h2>
    <ul className="product-stack">
      {features.filter(item=>item.visible && item.title.trim()).map((item,index)=>{
        const icon=featureIcons.find(icon=>icon===item.icon);
        const Icon=icons[icon??"sparkles"];
        const href=safeUrl(item.url);
        return <li className="product-repo" key={index}><Icon size={21} aria-hidden/><div>
          <h3 className="font-semibold">{item.title}</h3>
          {item.description && <p className="prose-text">{item.description}</p>}
          {href?.startsWith("https://") && <a href={href} target="_blank" rel="noopener noreferrer" aria-label={copy.learnMore+": "+item.title}>
            {copy.learnMore}<ArrowUpRight size={14} aria-hidden/>
          </a>}
        </div></li>;
      })}
    </ul>
    {children}
  </div>;
}

export function InstallationGuideList({locale,heading,guides,renderBody,children}:Props & {
  guides:NonNullable<ProjectStructuredContent["installationGuides"]>;renderBody:(body:string)=>ReactNode;
}) {
  const copy=projectContentCopy(locale);
  return <div className="product-stack"><h2>{heading}</h2>
    {children}
    {guides.map(item=><details className="release" open key={item.platform}>
      <summary><strong>{copy.platforms[item.platform]??item.platform}</strong></summary>
      {renderBody(item.body)}
    </details>)}
  </div>;
}

export function RoadmapList({locale,heading,entries,children}:Props & {entries:NonNullable<ProjectStructuredContent["roadmapEntries"]>}) {
  const copy=projectContentCopy(locale);
  return <div className="product-stack"><h2>{heading}</h2>
    {children}
    <ol className="product-stack">
      {entries.map((item,index)=><li className="product-repo" key={index}><div>
        <h3 className="font-semibold">{item.title}</h3>
        <p><span className="product-pill">{copy.statuses[item.status]??item.status}</span>
          {item.targetVersion && <span className="product-pill">{copy.versionPrefix}: {item.targetVersion}</span>}
        </p>
        {item.description && <p className="prose-text">{item.description}</p>}
      </div></li>)}
    </ol>
  </div>;
}
