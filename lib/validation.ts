export const COURSES = [
  "B.Tech CSE",
  "B.Tech IT",
  "B.Tech ECE",
  "B.Tech (Other)",
  "BCA",
  "MCA",
  "B.Sc (CS/IT)",
  "M.Tech",
  "Other",
] as const;

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_PATTERN = /^[6-9]\d{9}$/;
const NAME_PATTERN = /^\p{L}[\p{L} .'-]{1,99}$/u;

export function isValidEmail(value: string): boolean {
  return value.length <= 100 && EMAIL_PATTERN.test(value);
}

export function isValidName(value: string): boolean {
  return NAME_PATTERN.test(value);
}

export function isValidPhone(value: string): boolean {
  return PHONE_PATTERN.test(value);
}

export function passwordError(value: string): string | null {
  if (value.length < 8) return "Password must be at least 8 characters.";
  if (value.length > 72) return "Password must be 72 characters or fewer.";
  if (!/\p{L}/u.test(value) || !/\d/u.test(value)) {
    return "Password must contain at least one letter and one number.";
  }
  return null;
}
