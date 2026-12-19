import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  createComment,
  deleteComment,
  deletePost,
  getComments,
  likePost,
  repostPost,
  unlikePost,
} from "../../api";
import type { LikeResponse } from "../../api";
import { useUserStore } from "../../store/userStore";
import type { FeedPost, Photo } from "../../types";
import { formatDate, fullName } from "../../utils/format";
import { Avatar } from "../Avatar/Avatar";
import styles from "./PostCard.module.css";

interface PostCardProps {
  post: FeedPost;
}

// Списки публикаций, где может быть показана одна и та же запись.
const POST_LIST_KEYS = [["feed"], ["wall"], ["posts-search"]] as const;

function PhotoGallery({ photos }: { photos: Photo[] }) {
  if (!photos.length) return null;

  return (
    <div className={styles.photoGallery}>
      {photos.map((photo) =>
        photo.available === false ? (
          <p key={photo.id}>Фотография недоступна.</p>
        ) : (
          <a
            key={photo.id}
            href={photo.url}
            target="_blank"
            rel="noreferrer"
            className={styles.photoLink}
          >
            <img
              src={photo.preview || photo.url}
              alt="Фотография публикации"
              loading="lazy"
            />
          </a>
        ),
      )}
    </div>
  );
}

export function PostCard({ post }: PostCardProps) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState("");

  const name = fullName(post.author);
  const currentUser = useUserStore((state) => state.currentUser);
  const queryClient = useQueryClient();

  const commentsQuery = useQuery({
    queryKey: ["comments", post.id],
    queryFn: () => getComments(post.id),
    enabled: commentsOpen,
  });

  const updateLikeInCachedLists = (result: LikeResponse) => {
    const update = (posts: FeedPost[] | undefined) =>
      posts?.map((item) =>
        item.id === post.id
          ? { ...item, likedByMe: result.liked, likes: result.likes }
          : item,
      );

    for (const queryKey of POST_LIST_KEYS) {
      queryClient.setQueriesData<FeedPost[]>({ queryKey }, update);
    }
  };

  const likeMutation = useMutation({
    mutationFn: () => {
      if (!currentUser) {
        throw new Error("Войдите в аккаунт.");
      }

      return post.likedByMe ? unlikePost(post.id) : likePost(post.id);
    },
    onSuccess: updateLikeInCachedLists,
  });

  const repostMutation = useMutation({
    mutationFn: () => {
      if (!currentUser) {
        throw new Error("Войдите в аккаунт.");
      }

      // Если это уже репост, делимся исходной публикацией.
      const originalPostId = post.repostOf?.id ?? post.id;

      return repostPost(originalPostId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: () => {
      if (!currentUser) {
        throw new Error("Войдите в аккаунт.");
      }

      return createComment(post.id, commentText.trim());
    },
    onSuccess: () => {
      setCommentText("");
      queryClient.invalidateQueries({ queryKey: ["comments", post.id] });
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) => {
      if (!currentUser) {
        throw new Error("Войдите в аккаунт.");
      }

      return deleteComment(post.id, commentId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["comments", post.id] });
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  const deletePostMutation = useMutation({
    mutationFn: () => {
      if (!currentUser) {
        throw new Error("Войдите в аккаунт.");
      }

      return deletePost(post.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      queryClient.invalidateQueries({ queryKey: ["userPosts"] });
    },
  });

  const handleCommentSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentUser || !commentText.trim() || createCommentMutation.isPending) {
      return;
    }

    createCommentMutation.mutate();
  };

  return (
    <article className={styles.post}>
      <Avatar id={post.author.id} name={post.author.firstName} />

      <div className={styles.main}>
        <Link to={"/id/" + post.author.id} className={styles.author}>
          {name}
        </Link>

        {post.repostOf && (
          <p className={styles.repostCaption}>поделился(ась) публикацией</p>
        )}

        {post.repostOf ? (
          <div className={styles.repost}>
            <p className={styles.repostLabel}>Оригинальная публикация</p>

            <div className={styles.repostAuthor}>
              <Avatar
                id={post.repostOf.author.id}
                name={post.repostOf.author.firstName}
                size={36}
              />

              <div>
                <Link to={"/id/" + post.repostOf.author.id} className={styles.author}>
                  {fullName(post.repostOf.author)}
                </Link>

                <p className={styles.text}>{post.repostOf.text}</p>

                <PhotoGallery photos={post.repostOf.photos} />

                <time dateTime={post.repostOf.createdAt}>
                  {formatDate(post.repostOf.createdAt)}
                </time>
              </div>
            </div>
          </div>
        ) : (
          <>
            <p className={styles.text}>{post.text}</p>
            <PhotoGallery photos={post.photos} />
          </>
        )}

        <div className={styles.footer}>
          <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>

          <button
            type="button"
            onClick={() => likeMutation.mutate()}
            disabled={!currentUser || likeMutation.isPending}
            aria-pressed={post.likedByMe}
          >
            {post.likedByMe ? "❤️" : "🤍"} Нравится {post.likes}
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((open) => !open)}
            aria-expanded={commentsOpen}
          >
            💬 Комментарии {post.comments}
          </button>

          <button
            type="button"
            onClick={() => repostMutation.mutate()}
            disabled={!currentUser || repostMutation.isPending}
          >
            {repostMutation.isPending ? "Делимся..." : "Поделиться"}
          </button>

          {currentUser?.id === post.author.id && (
            <button
              type="button"
              className={styles.deleteButton}
              onClick={() => {
                if (window.confirm("Удалить эту публикацию?")) {
                  deletePostMutation.mutate();
                }
              }}
              disabled={deletePostMutation.isPending}
            >
              {deletePostMutation.isPending ? "Удаляем..." : "Удалить"}
            </button>
          )}
        </div>

        {deletePostMutation.isError && (
          <p role="alert">Не удалось удалить публикацию. Попробуйте ещё раз.</p>
        )}

        {likeMutation.isError && (
          <p role="alert">Не удалось изменить лайк. Попробуйте ещё раз.</p>
        )}

        {repostMutation.isError && (
          <p role="alert">
            Не удалось поделиться публикацией. Возможно, вы уже делились ею.
          </p>
        )}

        {commentsOpen && (
          <section className={styles.comments} aria-label="Комментарии к публикации">
            {commentsQuery.isLoading && <p>Загружаем комментарии...</p>}

            {commentsQuery.isError && (
              <p role="alert">Не удалось загрузить комментарии.</p>
            )}

            {commentsQuery.data?.map((comment) => (
              <div key={comment.id} className={styles.comment}>
                <Avatar
                  id={comment.author.id}
                  name={comment.author.firstName}
                  size={36}
                />

                <div className={styles.commentContent}>
                  <Link to={"/id/" + comment.author.id} className={styles.author}>
                    {fullName(comment.author)}
                  </Link>

                  <p>{comment.text}</p>

                  <div className={styles.commentFooter}>
                    <time dateTime={comment.createdAt}>
                      {formatDate(comment.createdAt)}
                    </time>

                    {currentUser?.id === comment.authorId && (
                      <button
                        type="button"
                        onClick={() => deleteCommentMutation.mutate(comment.id)}
                        disabled={deleteCommentMutation.isPending}
                      >
                        Удалить
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {currentUser ? (
              <form onSubmit={handleCommentSubmit}>
                <textarea
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  placeholder="Написать комментарий..."
                  rows={2}
                  maxLength={1000}
                  disabled={createCommentMutation.isPending}
                />

                <button
                  type="submit"
                  disabled={!commentText.trim() || createCommentMutation.isPending}
                >
                  {createCommentMutation.isPending ? "Отправляем..." : "Отправить"}
                </button>

                {createCommentMutation.isError && (
                  <p role="alert">Не удалось добавить комментарий.</p>
                )}
              </form>
            ) : (
              <p>Войдите в аккаунт, чтобы оставить комментарий.</p>
            )}

            {deleteCommentMutation.isError && (
              <p role="alert">Не удалось удалить комментарий.</p>
            )}
          </section>
        )}
      </div>
    </article>
  );
}
