export function isValidContactPhone(value) {
  return /^[0-9]{9}$/.test(String(value ?? "").trim());
}
