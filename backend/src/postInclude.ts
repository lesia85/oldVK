export const postInclude = {
  author: true,
  repostOf: {
    include: {
      author: true,
    },
  },
  _count: { select: { likes: true, comments: true } },
} as const;

// Дополнительная информация о лайках конкретного пользователя.
export const postIncludeWithLikes = {
  ...postInclude,
  likes: {
    select: {
      userId: true,
    },
  },
} as const;
