/** DUI salvadoreño: 8 dígitos, guion, dígito verificador. */
export function isValidDui(raw: string): boolean {
  const m = /^(\d{8})-?(\d)$/.exec(raw.trim());
  if (!m) return false;
  const digits = m[1]!.split("").map(Number);
  const sum = digits.reduce((acc, d, i) => acc + d * (9 - i), 0);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(m[2]);
}
