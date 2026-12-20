export function bdt(minor: string | bigint) {
  const digits = String(minor).padStart(3, "0");
  const whole = BigInt(digits.slice(0, -2)).toLocaleString("en-BD");
  return "BDT " + whole + (digits.endsWith("00") ? "" : "." + digits.slice(-2));
}
