
import { db } from "../db.ts";

// Поиск пользователей по имени и фамилии через PostgreSQL Full Text Search.
export async function searchUsers(viewerId: string, query: string) {
  const matches = await db.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "User"
    WHERE "id" <> ${viewerId}
      AND to_tsvector(
        'russian',
        concat_ws(' ', "firstName", "lastName")
      ) @@ plainto_tsquery('russian', ${query})
    ORDER BY
      ts_rank(
        to_tsvector('russian', concat_ws(' ', "firstName", "lastName")),
        plainto_tsquery('russian', ${query})
      ) DESC,
      "firstName" ASC,
      "lastName" ASC
    LIMIT 50
  `;

  if (matches.length === 0) {
    return [];
  }

  const users = await db.user.findMany({
    where: { id: { in: matches.map((match) => match.id) } },
  });

  const usersById = new Map(users.map((user) => [user.id, user]));

  return matches
    .map((match) => usersById.get(match.id))
    .filter((user) => user !== undefined);
}
