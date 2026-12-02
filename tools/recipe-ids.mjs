import { readFileSync } from "node:fs";

const registry = JSON.parse(readFileSync(new URL("./recipe-ids.json", import.meta.url), "utf8"));
const ids = Object.values(registry).flatMap((category) => Object.values(category));
if (new Set(ids).size !== ids.length) throw new Error("固定菜谱编号重复");

export function recipeId(category, name) {
  const id = registry[category]?.[name];
  const prefix = category === "chinese" ? "cn" : category === "western" ? "west" : null;
  if (!prefix || !id || !new RegExp(`^${prefix}-\\d{3,}$`, "u").test(id)) {
    throw new Error(`菜谱缺少有效的固定编号：${category} ${name}`);
  }
  return id;
}
