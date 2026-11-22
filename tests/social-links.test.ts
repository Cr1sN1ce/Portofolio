import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SocialLinks } from "@/components/site/social-links";
import { linkedinProfileUrl, parseSocialLinks, readSocialLinks } from "@/lib/social-links";

describe("LinkedIn profiles", () => {
  it("accepts personal profiles and normalizes the address without tracking", () => {
    expect(linkedinProfileUrl("https://linkedin.com/in/example-person?trk=example#about"))
      .toBe("https://www.linkedin.com/in/example-person/");
  });

  it.each([
    "", "http://linkedin.com/in/example", "https://linkedin.com.example/in/example",
    "https://www.linkedin.com@other.example/in/example", "https://other@linkedin.com/in/example",
    "https://linkedin.com:8080/in/example", "https://linkedin.com/company/example",
    "https://linkedin.com/in/example%2Fother", "https://linkedin.com/in/%", "javascript:void(0)",
  ])("rejects %j", value => {
    expect(linkedinProfileUrl(value)).toBeUndefined();
  });
});

describe("social links from CMS", () => {
  it("stores a variable list and ignores malformed or duplicate input", () => {
    expect(parseSocialLinks("Mastodon | https://social.example/@owner"))
      .toEqual([{label: "Mastodon", url: "https://social.example/@owner"}]);
    expect(parseSocialLinks("")).toEqual([]);
    expect(parseSocialLinks("Mastodon | http://social.example")).toBeNull();
    expect(parseSocialLinks("LinkedIn | https://social.example")).toBeNull();
    expect(parseSocialLinks("Profile | https://linkedin.com/company/example")).toBeNull();
    expect(parseSocialLinks("One | https://social.example\nTwo | https://social.example/")).toBeNull();
    expect(readSocialLinks([{label: "Bad", url: "javascript:void(0)"}])).toEqual([]);
  });

  it.each(["home", "contact", "footer"] as const)("renders the LinkedIn icon and safe link in %s only when configured", surface => {
    const settings = { github: "https://github.com/example", telegram: "", instagram: "", linkedin: "", socialLinks: [] };
    const empty = renderToStaticMarkup(createElement(SocialLinks, {settings, surface}));
    expect(empty).not.toContain("LinkedIn");

    const configured = renderToStaticMarkup(createElement(SocialLinks, {settings: {
      ...settings,
      linkedin: "https://linkedin.com/in/example-person",
      socialLinks: [{label: "Mastodon", url: "https://social.example/@owner"}],
    }, surface}));
    expect(configured).toContain('href="https://www.linkedin.com/in/example-person/" target="_blank" rel="noopener noreferrer"');
    expect(configured).toContain("<svg");
    expect(configured).toContain("LinkedIn</a>");
    if (surface === "home") expect(configured).not.toContain("Mastodon");
    else expect(configured).toContain("Mastodon");
  });
});
