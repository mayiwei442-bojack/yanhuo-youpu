import assert from "node:assert/strict";
import { createRecipeCatalog, createRecipeSnapshot, splitRecipeSteps } from "../../tools/workflow/recipe-state.mjs";
import { validateRecipeChange, validateRecipeAddition } from "../../tools/workflow/validate-recipe.mjs";

const original = createRecipeCatalog();
const withoutRecipe = createRecipeCatalog([
  ["chinese", "cn", original.filter((item) => item.category === "chinese" && item.id !== "cn-012").map((item) => item.record)],
  ["western", "west", original.filter((item) => item.category === "western").map((item) => item.record)]
]);
for (const item of withoutRecipe) {
  assert.equal(item.id, original.find((before) => before.record.name === item.record.name).id);
}
const elevenSteps = Array.from({ length: 11 }, (_, index) => `${index + 1}）操作${index + 1}。`).join("");
assert.equal(splitRecipeSteps(elevenSteps).length, 11);
assert.equal(splitRecipeSteps(elevenSteps)[9], "10）操作10。");
assert.equal(splitRecipeSteps(elevenSteps)[10], "11）操作11。");
assert.deepEqual(splitRecipeSteps("1）加入（面粉 / 20）克盐。2）加入（份数 * 5）g油。"), ["1）加入（面粉 / 20）克盐。", "2）加入（份数 * 5）g油。"]);
const beforeSnapshot = createRecipeSnapshot(original);
const validEdit = structuredClone(original);
validEdit.find((item) => item.id === "cn-001").record.ingredients += "；白胡椒少许";
const valid = validateRecipeChange({ beforeSnapshot, currentCatalog: validEdit, targetId: "cn-001", requireChange: true });
assert.equal(valid.ok, true);

const unrelatedEdit = structuredClone(validEdit);
unrelatedEdit.find((item) => item.id === "cn-002").record.steps += "4）不应出现的改动。";
const unrelated = validateRecipeChange({ beforeSnapshot, currentCatalog: unrelatedEdit, targetId: "cn-001", requireChange: true });
assert.equal(unrelated.ok, false);
assert(unrelated.errors.some((error) => error.includes("cn-002")));

const malformed = structuredClone(validEdit);
malformed.find((item) => item.id === "cn-001").record.steps = "只有一步";
const badStructure = validateRecipeChange({ beforeSnapshot, currentCatalog: malformed, targetId: "cn-001", requireChange: true });
assert.equal(badStructure.ok, false);
assert(badStructure.errors.some((error) => error.includes("至少需要 2 条")));

const stableFieldEdit = structuredClone(validEdit);
stableFieldEdit.find((item) => item.id === "cn-001").record.img = "changed.png";
const badStableField = validateRecipeChange({ beforeSnapshot, currentCatalog: stableFieldEdit, targetId: "cn-001", requireChange: true });
assert.equal(badStableField.ok, false);
assert(badStableField.errors.some((error) => error.includes("img")));

const correctedSource = structuredClone(validEdit);
correctedSource.find((item) => item.id === "cn-001").record.source = "https://example.com/correct-source";
const allowedSourceChange = validateRecipeChange({
  beforeSnapshot,
  currentCatalog: correctedSource,
  targetId: "cn-001",
  requireChange: true,
  allowedStableFieldChanges: ["source"]
});
assert.equal(allowedSourceChange.ok, true);

const stillRejectsImage = structuredClone(correctedSource);
stillRejectsImage.find((item) => item.id === "cn-001").record.img = "changed.png";
const sourceOnlyMeansSourceOnly = validateRecipeChange({
  beforeSnapshot,
  currentCatalog: stillRejectsImage,
  targetId: "cn-001",
  requireChange: true,
  allowedStableFieldChanges: ["source"]
});
assert.equal(sourceOnlyMeansSourceOnly.ok, false);
assert(sourceOnlyMeansSourceOnly.errors.some((error) => error.includes("img")));

const appendTarget = { id: "west-999", category: "western", index: original.filter((item) => item.category === "western").length, record: { ...original.find((item) => item.id === "west-001").record, name: "测试肉酱" } };
appendTarget.id = `west-${String(appendTarget.index + 1).padStart(3, "0")}`;
const appended = [...structuredClone(original), appendTarget];
assert.equal(validateRecipeAddition({ beforeSnapshot, currentCatalog: appended, targetId: appendTarget.id }).ok, true);
const shifted = structuredClone(appended);
shifted[0].record.name = "误改旧菜谱";
assert.equal(validateRecipeAddition({ beforeSnapshot, currentCatalog: shifted, targetId: appendTarget.id }).ok, false);
assert.equal(validateRecipeAddition({ beforeSnapshot, currentCatalog: appended, targetId: "west-999" }).ok, false);

console.log(JSON.stringify({
  ok: true,
  phase: 6,
  validTargetOnlyEdit: valid.ok,
  detectsUnrelatedEdit: !unrelated.ok,
  detectsMalformedSteps: !badStructure.ok,
  protectsStableFields: !badStableField.ok,
  allowsExplicitSourceCorrection: allowedSourceChange.ok,
  sourceCorrectionDoesNotAllowOtherStableFields: !sourceOnlyMeansSourceOnly.ok
}, null, 2));
