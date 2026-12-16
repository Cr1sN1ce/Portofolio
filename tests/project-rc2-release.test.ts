import {describe,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
import {readPublicGitHubRepo} from "@/lib/public-github-repo";
import {releaseFromHash,releaseFragment} from "@/lib/project-experience";

describe("release deep links",()=>{
  it("round trips labels without writing URL syntax into the page",()=>{
    expect(releaseFragment("v3.2.0+win / QA")).toBe("#releases/v3.2.0%2Bwin%20%2F%20QA");
    expect(releaseFromHash(releaseFragment("v3.2.0+win / QA"))).toBe("v3.2.0+win / QA");
    expect(releaseFromHash("#downloads")).toBe("");
    expect(releaseFromHash("#releases/%")).toBe("");
  });
});

describe("public GitHub metadata",()=>{
  const facts={full_name:"Example/Sample",private:false,visibility:"public",stargazers_count:12,forks_count:2,open_issues_count:5};
  it("requests public GitHub anonymously with bounded and cached fetch",async()=>{
    const fetch=vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json(facts));
    expect(await readPublicGitHubRepo("https://github.com/Example/Sample",fetch)).toMatchObject({stargazers_count:12});
    const [url,init]=fetch.mock.calls[0];
    expect(url).toBe("https://api.github.com/repos/example/sample");
    expect(new Headers(init?.headers).has("Authorization")).toBe(false);
    expect(init?.redirect).toBe("error");
    expect(init?.next?.revalidate).toBe(3600);
  });
  it("uses link-only fallback for mismatched, unverified, unavailable, or private metadata",async()=>{
    const request=vi.fn<typeof fetch>();
    expect(await readPublicGitHubRepo("https://github.com.example.net/Example/Sample",request)).toBeNull();
    expect(request).not.toHaveBeenCalled();
    for (const result of [
      Response.json({...facts,full_name:"other/repo"}),Response.json({...facts,private:true}),new Response(null,{status:429}),
    ]) {
      request.mockResolvedValueOnce(result);
      expect(await readPublicGitHubRepo("https://github.com/Example/Sample",request)).toBeNull();
    }
  });
});
