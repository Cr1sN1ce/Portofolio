// Explicitly opt-in, local Playwright data. Never added to the public catalog.
import type {Project, ReleaseAsset, Translation} from "./data";
import type {ProjectLayout} from "@/lib/project-experience";

const names:Record<ProjectLayout,string>={software:"RC2 Test Software",web:"RC2 Test Web Project",extension:"RC2 Test Browser Extension","case-study":"RC2 Test Case Study"};
const covers=["/showcase/furros.png","/showcase/chocolate.png"];
const checksum="0123456789abcdef".repeat(4);
const linuxAsset:ReleaseAsset={id:"8f2199c7-d7db-4ade-a8c4-e9587cd81f22",os:"linux",architecture:"x64",format:"appimage",bytes:2048,sha256:checksum,portable:true,source:"external",signature_info:null,url:"https://example.test/linux.appimage"};
const windowsAsset:ReleaseAsset={id:"f69075ec-112c-4f93-b029-f4cac6d6a508",os:"windows",architecture:"x64",format:"exe",bytes:4096,sha256:checksum,portable:false,source:"external",signature_info:null,url:"https://example.test/windows.exe"};
const layouts=["software","web","extension","case-study"] as const;
const endIndex=layouts.length;
function text(layout:ProjectLayout,locale:string):Translation {
  return {locale,title:names[layout],summary:"Local RC2 fixture",description:"A fictional project exclusively for controlled browser checks.",
    specifications:{"Test specification":"Demo data"},
    localized:{
      layout,faq:{"Test question?":"Test answer."},
      keyFeatures:[
        {title:"First visible feature",description:"Local fixture feature",icon:"sparkles",url:"https://example.test/feature",visible:true},
        {title:"Hidden fixture feature",description:"Not public",icon:"shield",url:"",visible:false},
        {title:"Last visible feature",description:"Second visible item",icon:"code",url:"",visible:true},
      ],
      installationGuides:[{platform:"windows",body:"Windows fixture instructions."},{platform:"linux",body:"Linux fixture instructions."}],
      roadmapEntries:[{title:"Next fixture milestone",description:"Test plan",status:"in-progress",targetVersion:"2.0.0"}],
      sectionOrder:["roadmap","features","gallery","releases","installation","requirements","faq","feedback"],
      ...(layout==="extension"?{extensionStores:{
        chrome:"https://chromewebstore.google.com/detail/ublock-origin/cjpalhdlnbpafiamejdnhcphjbkeiagm",
        firefox:"https://addons.mozilla.org/en-US/firefox/addon/ublock-origin/",
      }}:{}),
      ...(layout==="case-study"?{hiddenSections:["requirements"]}:{}),
    }};
}
export function projectExperienceFixture(slug:string):Project|null {
  const layout=layouts.find(value=>slug==="qa-rc2-"+value);
  if(!layout)return null;
  return {id:slug,slug,project_type:layout==="software"?"desktop":layout,lifecycle:"active",open_source:true,featured:false,position:endIndex+1,year:2026,
    technologies:["TypeScript"],categories:[],
    translations:["en","ro","ru"].map(locale=>text(layout,locale)),
    links:layout==="web"?[{kind:"website",url:"https://example.test/demo"}]:[],
    media:[...covers.map((url,position)=>({kind:"image" as const,url,alt:`Fixture image ${position+1}`,position,cover:position===0})),
      {kind:"video",url:"/showcase/qa-fixture.webm",alt:"Fixture video",position:2,cover:false}],
    releases:layout==="software"?[
      {id:"rc2-test-release-1",version:"1.2.0",released_on:"2026-10-01",channel:"stable",notes:"Current release notes",notes_locale:"en",recommended:true,assets:[linuxAsset,windowsAsset]},
      {id:"rc2-test-release-2",version:"1.1.0-beta.1",released_on:"2026-09-01",channel:"beta",notes:"Historical beta notes",notes_locale:"en",assets:[{...linuxAsset,id:"1da85814-c6e6-49a5-82a6-16576e92db80"}]},
    ]:[],
  };
}
