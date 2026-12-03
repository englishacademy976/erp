/** Two letters for an avatar: "Б. Анужин" → "АБ". */
export function initials(name: string) {
  const parts = name
    .replace(/[^\p{L}\s.-]/gu, "")
    .split(/[\s.]+/)
    .filter(Boolean);
  return ((parts.at(-1)?.[0] ?? "") + (parts.length > 1 ? (parts[0]?.[0] ?? "") : "")).toUpperCase() || "?";
}
