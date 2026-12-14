// Kullanıcıya kendi dilinde gösterilecek hatalar. Ekran, kodu `auth.err.<code>` metnine çevirir.
export type UserErrorCode = 'taken' | 'wrongLogin' | 'weakPassword' | 'confirmOn' | 'notGuest' | 'invalid' | 'rateLimit';

export class UserError extends Error {
  constructor(readonly code: UserErrorCode) {
    super(code);
    this.name = 'UserError';
  }
}
