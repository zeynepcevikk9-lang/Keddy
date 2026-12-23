// Kullanıcıya kendi dilinde gösterilecek hatalar. Ekran, kodu `auth.err.<code>` metnine çevirir.
export type UserErrorCode = 'taken' | 'wrongLogin' | 'weakPassword' | 'confirmOn' | 'notGuest' | 'invalid' | 'blocked' | 'rateLimit' | 'emailTaken' | 'badEmail' | 'samePassword' | 'notReady';

export class UserError extends Error {
  constructor(readonly code: UserErrorCode) {
    super(code);
    this.name = 'UserError';
  }
}
