import { z } from "zod";

/** What every new password must be, wherever it is chosen. */
export const newPassword = z
  .string()
  .min(8, "Нууц үг дор хаяж 8 тэмдэгт байна.")
  .max(128, "Нууц үг хэт урт байна.")
  .regex(/\p{L}/u, "Нууц үгэнд дор хаяж нэг үсэг байна.")
  .regex(/\d/, "Нууц үгэнд дор хаяж нэг тоо байна.");
