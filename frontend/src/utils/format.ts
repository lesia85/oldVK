// небольшие функции для показа дат и имен

// превращает 2026-12-08T18:40:00 в строку вида "8 декабря 2026 в 18:40"
export function formatDate(iso: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  return day + " в " + time;
}

// полное имя пользователя
export function fullName(user: { firstName: string; lastName: string }): string {
  return user.firstName + " " + user.lastName;
}
