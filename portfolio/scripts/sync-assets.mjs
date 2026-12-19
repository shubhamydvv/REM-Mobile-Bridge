import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const portfolioRoot = resolve(here, "..");
const repoRoot = resolve(portfolioRoot, "..");

const brandSrc = join(repoRoot, "brand");
const brandDest = join(portfolioRoot, "public", "brand");
const assetsDest = join(portfolioRoot, "public", "assets");

mkdirSync(brandDest, { recursive: true });
mkdirSync(assetsDest, { recursive: true });

if (existsSync(brandSrc)) {
  for (const file of readdirSync(brandSrc)) {
    if (/\.(png|jpe?g|webp|svg)$/i.test(file)) {
      copyFileSync(join(brandSrc, file), join(brandDest, file));
    }
  }
}

const iconSrc = join(repoRoot, "assets", "icon.png");
if (existsSync(iconSrc)) {
  copyFileSync(iconSrc, join(assetsDest, "icon.png"));
}
