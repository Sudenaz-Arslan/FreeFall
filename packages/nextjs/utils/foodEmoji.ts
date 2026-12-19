// Ürün adına göre emoji ve renk seçer (pasta, ekmek, simit...)
const FOODS: [RegExp, string, string][] = [
  [/pasta|kek|cake/i, "🍰", "from-pink-500/30 to-rose-500/10"],
  [/kruvasan|croissant/i, "🥐", "from-amber-500/30 to-yellow-500/10"],
  [/simit|bagel/i, "🥯", "from-orange-500/30 to-amber-500/10"],
  [/ekmek|somun|baget|bread/i, "🍞", "from-yellow-600/30 to-amber-700/10"],
  [/kurabiye|cookie/i, "🍪", "from-amber-700/30 to-orange-800/10"],
  [/donut|halka/i, "🍩", "from-fuchsia-500/30 to-pink-500/10"],
  [/sandviç|sandvic|tost/i, "🥪", "from-lime-500/30 to-green-500/10"],
  [/pizza/i, "🍕", "from-red-500/30 to-orange-500/10"],
  [/börek|borek|poğaça|pogaca/i, "🥟", "from-yellow-500/30 to-orange-500/10"],
  [/sütlaç|sutlac|puding|tatlı|tatli|baklava/i, "🍮", "from-yellow-400/30 to-amber-500/10"],
  [/cupcake|muffin/i, "🧁", "from-violet-500/30 to-pink-500/10"],
  [/kahve|coffee/i, "☕", "from-stone-500/30 to-amber-900/10"],
];

export const foodEmoji = (name = "") => FOODS.find(([re]) => re.test(name))?.[1] ?? "🧁";
export const foodTint = (name = "") =>
  FOODS.find(([re]) => re.test(name))?.[2] ?? "from-violet-500/30 to-fuchsia-500/10";
