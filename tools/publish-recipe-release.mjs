import assert from "node:assert/strict";
import { createConfiguredEmbeddingProvider } from "../src/rag/embedding-provider.mjs";
import { sha256 } from "../src/rag/normalize.mjs";
import { createSupabaseClient, resolveSupabaseConfig } from "../src/rag/supabase-client.mjs";

export async function publishRecipeRelease(release, environment = process.env) {
  const fetchImpl = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(45000) });
  const client = createSupabaseClient({ ...resolveSupabaseConfig(environment), fetchImpl });
  const readBack = () => client.select("kb_documents", {
    columns: "project_recipe_id,normalized_json", filters: { project_release_id: release.id }
  });
  const verify = (rows) => {
    const stored = new Map(rows.map((row) => [row.project_recipe_id, row.normalized_json]));
    assert.equal(stored.size, release.recipes.length);
    for (const recipe of release.recipes) {
      assert.deepEqual(stored.get(recipe.id), recipe, `数据库配方与网页不一致：${recipe.id}`);
    }
  };
  const staged = await readBack();
  if (staged.length) {
    verify(staged);
    return;
  }
  const provider = createConfiguredEmbeddingProvider({ env: environment, fetchImpl });
  const records = release.recipes.map((recipe) => {
    const text = [recipe.name, recipe.en, recipe.cuisine,
      ...recipe.ingredients.map((ingredient) => ingredient.raw),
      ...recipe.steps.map((step) => step.instruction)].filter(Boolean).join("\n");
    return { id: recipe.id, name: recipe.name, cuisine: recipe.cuisine, text, recipe, hash: sha256(recipe) };
  });
  const vectors = await provider.embedTexts(records.map((record) => record.text), { inputType: "document" });
  const count = await client.rpc("publish_kb_project_recipes", {
    release_id: release.id,
    records: records.map((record, index) => ({ ...record, embedding: vectors[index] })),
    model: provider.model
  });
  assert.equal(count, records.length);
  verify(await readBack());
}
