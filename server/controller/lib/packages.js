const LIST = [
  { selectId: "1", key: "FREE", name: "Free", amountVnd: 0 },
  { selectId: "2", key: "PLUS", name: "Plus", amountVnd: 200_000 },
  { selectId: "3", key: "PROLITE", name: "Pro Lite", amountVnd: 100_000 },
  { selectId: "4", key: "PRO", name: "Pro", amountVnd: 5_000_000 },
];

export const PACKAGES_BY_SELECTION = Object.fromEntries(
  LIST.map((p) => [p.selectId, p])
);

export const PACKAGES_BY_KEY = Object.fromEntries(LIST.map((p) => [p.key, p]));

export function getPackageByKey(key) {
  if (!key) return undefined;
  return PACKAGES_BY_KEY[String(key).toUpperCase()];
}
