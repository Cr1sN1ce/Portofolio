import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

function luminance(hex: string) {
  const value = hex.length === 3 ? [...hex].map(character => character.repeat(2)).join("") : hex;
  const channels = [0, 2, 4].map(offset => {
    const number = parseInt(value.slice(offset, offset + 2), 16) / 255;
    return number <= .04045 ? number / 12.92 : ((number + .055) / 1.055) ** 2.4;
  });
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
}

it("keeps text and focus contrast in both main palettes", () => {
  for (const theme of [":root", ".dark"]) {
    const blocks = Array.from(css.matchAll(new RegExp(theme.replace(".", "\\.") + "\\s*\\{([^}]+)\\}", "g")));
    const color = (name: string) => {
      const hex = blocks.at(-1)?.[1].match(new RegExp("--" + name + ": #([a-f0-9]+);", "i"))?.[1];
      if (!hex) throw new Error("Missing token " + name);
      return luminance(hex);
    };
    for (const [a,b,minimum] of [
      ["foreground","background",4.5], ["muted-foreground","muted",4.5],
      ["primary-foreground","primary",4.5], ["primary","background",4.5], ["ring","background",3],
    ] as const) {
      const pair = [color(a),color(b)].sort((x,y) => y-x);
      expect((pair[0] + .05) / (pair[1] + .05), theme + " " + a + " / " + b).toBeGreaterThanOrEqual(minimum);
    }
  }
});
