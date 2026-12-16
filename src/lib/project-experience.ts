import type { Project, Release, ReleaseAsset } from "@/content/data";

export const projectLayouts = ["software", "web", "extension", "case-study"] as const;
export type ProjectLayout = typeof projectLayouts[number];
export const optionalProjectSections=["gallery","requirements","installation","roadmap","faq"] as const;
export type OptionalProjectSection=typeof optionalProjectSections[number];
export type VisitorOS = "windows" | "macos" | "linux" | "android";

export function defaultLayout(type: string): ProjectLayout {
  if (type === "web") return "web";
  if (type === "design" || type === "experiments") return "case-study";
  return "software";
}

export function preferredRelease(releases: Release[]) {
  const ready = releases.filter(release => release.assets.length > 0);
  return ready.find(release => release.recommended && release.channel === "stable")
    ?? ready.find(release => release.recommended)
    ?? ready.find(release => release.channel === "stable")
    ?? ready[0];
}

export function visitorOS(agent: string): VisitorOS | undefined {
  if (/android/i.test(agent)) return "android";
  if (/iphone|ipad|ipod|cros/i.test(agent)) return;
  if (/windows/i.test(agent)) return "windows";
  if (/macintosh|mac os/i.test(agent) && !/mobile/i.test(agent)) return "macos";
  if (/linux/i.test(agent)) return "linux";
}

export function suggestedAsset(assets: ReleaseAsset[], os?: VisitorOS, architecture?: string) {
  if (!os) return undefined;
  const exact = assets.filter(asset => asset.os === os);
  if (!exact.length) return;
  const native = architecture ? exact.filter(asset => normalizeArchitecture(asset.architecture) === architecture) : [];
  const universal = exact.filter(asset => /^(any|universal|all)$/i.test(asset.architecture));
  const group = native.length ? native : universal.length ? universal : exact;
  // An OS match alone cannot disambiguate incompatible architectures.
  if (!native.length && !universal.length) return;
  return group.find(asset => asset.distribution === "installer" && !asset.portable)
    ?? group.find(asset => asset.distribution === "package" && !asset.portable)
    ?? group.find(asset => asset.distribution !== "source");
}

export function normalizeArchitecture(value: string) {
  return value.toLowerCase().replace(/^(amd64|x86_64|x64)$/, "x64").replace(/^(aarch64|arm64)$/, "arm64");
}

export function formatReleaseTitle(release: Release) {
  const title = release.title?.trim();
  if (!title) return release.version;
  const source=title.toLowerCase(), version=release.version.toLowerCase();
  const boundary=(value:string|undefined)=>value===undefined || !/[\w.]/.test(value);
  if (version) for (const candidate of [version,"v"+version]) {
    for(let start=source.indexOf(candidate);start>=0;start=source.indexOf(candidate,start+1)) {
      if (boundary(source[start-1]) && boundary(source[start+candidate.length])) return title;
    }
  }
  return `${title} · ${release.version}`;
}

export function projectPlatforms(project: Pick<Project, "releases">) {
  return [...new Set(project.releases.flatMap(release => release.assets.map(asset => asset.os)))];
}

export function releaseFragment(version:string) {
  return "#releases/"+encodeURIComponent(version);
}

export function releaseFromHash(hash:string) {
  if (!hash.startsWith("#releases/") || hash.length>1300) return "";
  try {
    const version=decodeURIComponent(hash.slice("#releases/".length));
    return version.length<=200 ? version : "";
  } catch { return ""; }
}

export function releaseAnchor(version:string) {
  return "release-"+encodeURIComponent(version);
}
