import { chinese, western } from "../recipe_data.mjs";
import { recipeId } from "../recipe-ids.mjs";

const GROUPS = [
  ["chinese", "cn", chinese],
  ["western", "west", western]
];

export function createRecipeCatalog(groups = GROUPS) {
  return groups.flatMap(([category, prefix, recipes]) => recipes.map((recipe, index) => ({
    id: recipeId(category, recipe.name),
    category,
    index,
    record: structuredClone(recipe)
  })));
}

export function createRecipeSnapshot(catalog = createRecipeCatalog()) {
  return {
    schemaVersion: 1,
    source: "tools/recipe_data.mjs",
    createdAt: new Date().toISOString(),
    recipes: catalog
  };
}

export { splitRecipeSteps } from "../recipe-step-metadata.mjs";

export function splitRecipeIngredients(text) {
  return String(text || "").split(/[；;]/u).map((part) => part.trim()).filter(Boolean);
}
