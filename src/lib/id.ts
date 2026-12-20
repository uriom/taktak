/** Генерация ID в формате Куфара: 10 цифр, например 1101914071. */
export function generateAdId(): number {
  const base = 1_101_000_000;
  return base + Math.floor(Math.random() * 8_000_000);
}

export function uid(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 10);
}
