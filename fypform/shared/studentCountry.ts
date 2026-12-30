export const countries = [
  "Malaysia",
  "Indonesia",
  "Bangladesh",
  "Somalia",
  "Pakistan",
  "Sudan",
  "Nigeria",
  "India",
  "Yemen",
  "Thailand",
  "Kenya",
  "Sri Lanka",
  "Palestine",
  "Egypt",
  "Afghanistan",
  "Myanmar",
  "Maldives",
  "Ghana",
  "Nepal",
  "Syria",
];
// Independent fictional assignments. The permutation spreads programmes and
// attendance levels across countries without deriving nationality from names.
export function sampleCountry(n: number) {
  const position = ((n - 1) * 13 + Math.floor((n - 1) / 20) * 7) % 20;
  return countries[
    [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 0, 1, 2, 0][position]
  ];
}
export function profileCountry(
  id: string,
  demo: boolean,
  reported?: string | null
) {
  if (demo && /^AIUCFGS0(00[1-9]|0[1-7]\d|080)$/.test(id))
    return sampleCountry(Number(id.slice(-3)));
  return reported?.trim() || "Unreported";
}
