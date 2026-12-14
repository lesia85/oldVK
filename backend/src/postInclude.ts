export const postInclude = {
  author: true,
  repostOf: {
    include: {
      author: true,
    },
  },
  _count: { select: { likes: true, comments: true } },
} as const;