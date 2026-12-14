
import { db } from "../db.ts";

// Поиск публикаций по тексту через PostgreSQL Full Text Search.
export async function searchPosts(query: string) {
  const matches = await db.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "Post"
    WHERE to_tsvector('russian', "text")
      @@ plainto_tsquery('russian', ${query})
    ORDER BY
      ts_rank(
        to_tsvector('russian', "text"),
        plainto_tsquery('russian', ${query})
      ) DESC,
      "createdAt" DESC
    LIMIT 50
  `;

  return matches.map((match) => match.id);
}
