// Ролі користувачів для предметної області «Будівельні матеріали» (варіант 6)
export enum Role {
  Admin = 'ADMIN',
  Supplier = 'SUPPLIER',
  Builder = 'BUILDER',
}

// Роль, яка призначається під час самостійної реєстрації
export const DEFAULT_ROLE = Role.Builder;
