/** The academy's public name and contacts, shown on the sign-in pages. Change them here only. */
export const ACADEMY = {
  name: "The English Academy of Mongolia",
  nameMn: "Монголын Англи Хэлний Академи",
  phones: ["7000-3999", "7000-4999"],
  address: { building: "TIME CENTER", street: "Баруун 4 зам, MaxMall-ын замын эсрэг талд, Улаанбаатар" },
  facebook: { label: "The English Academy Of Mongolia", url: "https://www.facebook.com/centerIBT" },
} as const;

/** "7000-3999" as a link a phone can dial. */
export const telHref = (phone: string) => `tel:+976${phone.replace(/\D/g, "")}`;
