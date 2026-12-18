// Both PS.kz and per-shop Firebase Hosting must include lazy themes and their images.
import fs from "node:fs";
const read = path => fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");
const designs = JSON.parse(read("src/v5/designs.json"));
export const designFiles = new Set([
  "assets/bento3/bento3.css","assets/bento3/bento3.js","assets/bento3/emblems.png"
]);
for (const key of Object.keys(designs)) {
  const file = "d-v5-"+key+".js";
  designFiles.add(file);
  for (const image of read(file).matchAll(/assets\/v5\/[a-z0-9_-]+\.(?:webp|png|jpe?g|svg)/gi)) {
    designFiles.add(image[0]);
  }
}
