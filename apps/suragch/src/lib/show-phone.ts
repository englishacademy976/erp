/** "9911 2233": a stored number as people read it. Anything else stays as it is. */
export const showPhone = (phone: string) => (/^\d{8}$/.test(phone) ? `${phone.slice(0, 4)} ${phone.slice(4)}` : phone);
