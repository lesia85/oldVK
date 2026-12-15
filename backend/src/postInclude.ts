export const postInclude = {
  author: true,
  photos: {
    include: {
      photo: true,
    },
    orderBy: {
      position: "asc",
    },
  },
  repostOf: {
    include: {
      author: true,
      photos: {
        include: {
          photo: true,
        },
        orderBy: {
          position: "asc",
        },
      },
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
