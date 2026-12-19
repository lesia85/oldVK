// Адрес, на который нужно вернуть пользователя после входа или регистрации.
// Берём только внутренний путь из state, иначе уходим в ленту.
export function afterAuthRedirect(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;

  if (typeof from === "string" && from.startsWith("/") && !from.startsWith("//")) {
    return from;
  }

  return "/feed";
}
