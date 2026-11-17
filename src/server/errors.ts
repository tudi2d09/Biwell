/** Kesalahan yang pesannya aman ditampilkan ke pengguna (Bahasa Indonesia). */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

export function assertUser(condition: unknown, message: string): asserts condition {
  if (!condition) throw new UserError(message);
}

export function isFiniteNumber(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}
