import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export async function readProjectRecipeRelease(file) {
  const text = await readFile(file, "utf8");
  const match = text.match(/^\/\*[^\n]*\*\/\s*window\.YANHUO_RECIPES = (\[[\s\S]*\]);\s*$/u);
  if (!match) throw new Error("前端菜谱文件格式无效");
  const recipes = JSON.parse(match[1]).map((recipe) => ({
    id: recipe.id,
    name: recipe.name,
    en: recipe.en,
    cuisine: recipe.cuisine,
    ingredients: recipe.ingredients.map(({ name, label }) => ({ name, raw: label })),
    steps: recipe.steps.map(({ instruction }, index) => ({ order: index + 1, instruction })),
    time: recipe.time,
    defaultServings: recipe.defaultServings,
    sourceLimitations: recipe.sourceLimitations || []
  }));
  if (!recipes.length) throw new Error("发布菜谱不能为空");
  const id = createHash("sha256").update(text.replace(/\r\n/gu, "\n")).update(JSON.stringify(recipes)).digest("hex");
  return { id, recipes };
}

const bundledReleaseUrl = new URL("./published-recipe-release.json", import.meta.url);
let bundledRelease;

export async function loadRecipeReleaseId(localRelease) {
  if (localRelease?.id) return localRelease.id;
  bundledRelease ??= readFile(bundledReleaseUrl, "utf8").then(JSON.parse).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  const release = await bundledRelease;
  if (!release?.id) throw new Error("缺少菜谱发布版本号");
  return release.id;
}
