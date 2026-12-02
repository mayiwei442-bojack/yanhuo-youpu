// Presentation terminology. Source records and collected evidence retain their original wording.
const replacements = [
  [/淀粉质土豆[（(]Russet[）)]/gu, "土豆"],
  [/罗马生菜或球生菜/gu, "生菜"],
  [/意式腌猪颊肉（或意式腌五花肉、培根）/gu, "培根"],
  [/（可用意式腌五花肉或培根替代）/gu, ""],
  [/切达或蒙特雷杰克芝士/gu, "芝士"],
  [/佩科里诺罗马诺芝士|蒙特雷杰克芝士|格鲁耶尔干酪|帕尔马干酪|帕玛森芝士|帕玛森|马苏里拉|菲达芝士|切达芝士/gu, "芝士"],
  [/弗吉尼亚火腿|帕尔马火腿/gu, "火腿"],
  [/意式腌猪颊肉|意式腌五花肉/gu, "培根"],
  [/犹太盐|粗粒盐|海盐|食用盐/gu, "盐"],
  [/特级初榨橄榄油/gu, "橄榄油"],
  [/新鲜泰国小米椒|泰国小米椒/gu, "小米椒"],
  [/罗马生菜|球生菜/gu, "生菜"],
  [/大黄洋葱|白洋葱|黄洋葱|红洋葱|紫洋葱/gu, "洋葱"],
  [/中等大小番茄|小番茄|西红柿/gu, "番茄"],
  [/小土豆/gu, "土豆"],
  [/低钠鸡汤/gu, "鸡汤"],
  [/低钠高汤/gu, "高汤"],
  [/通用面粉|中筋面粉/gu, "面粉"],
  [/干意大利长面|硬质杜兰意大利面/gu, "意大利面"],
  [/龙口粉丝|红薯粉丝/gu, "粉丝"],
  [/卡拉马塔橄榄/gu, "橄榄"],
  [/第戎芥末/gu, "芥末"],
  [/Marmite酵母酱|Marmite 酵母酱|Marmite/gu, "酵母酱"],
  [/绍兴酒/gu, "料酒"],
  [/味极鲜酱油|鲜酱油/gu, "酱油"],
  [/芝麻香油|芝麻油|麻油/gu, "香油"],
  [/无味吉利丁粉|无味明胶/gu, "吉利丁粉"],
  [/无盐黄油/gu, "黄油"],
  [/现磨(?=黑胡椒|白胡椒|肉豆蔻)/gu, ""],
  [/冷冻(?=豌豆|青豆)/gu, ""]
];

export function displayIngredients(text) {
  return String(text).split(/(\]\([^)]*\))/gu).map((part) => {
    if (part.startsWith("](")) return part;
    return replacements.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), part);
  }).join("");
}
