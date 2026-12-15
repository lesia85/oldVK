// страница "Новости", лента записей всех пользователей
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createPost, getFeed } from "../api";
import { Box } from "../components/Box/Box";
import { PostCard } from "../components/PostCard/PostCard";
import { Status } from "../components/Status/Status";
import { useUserStore } from "../store/userStore";

export function FeedPage() {
  const [text, setText] = useState("");
  const currentUser = useUserStore((state) => state.currentUser);
  const queryClient = useQueryClient();

  // Загружаем общую ленту публикаций.
  const { data, isLoading, isError } = useQuery({
  queryKey: ["feed", currentUser?.id],
  queryFn: () => getFeed(currentUser!.id),
  enabled: Boolean(currentUser),
});

  // Создаём публикацию и обновляем ленту после успеха.
  const createPostMutation = useMutation({
    mutationFn: () => createPost(currentUser!.id, text.trim()),
    onSuccess: () => {
      setText("");
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentUser || !text.trim() || createPostMutation.isPending) {
      return;
    }

    createPostMutation.mutate();
  };

  return (
    <Box title="Новости">
      <form onSubmit={handleSubmit}>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Что у вас нового?"
          rows={3}
          disabled={!currentUser || createPostMutation.isPending}
        />

        {!currentUser && (
          <p>Сначала выберите демо-пользователя в шапке страницы.</p>
        )}

        <button
          type="submit"
          disabled={!currentUser || !text.trim() || createPostMutation.isPending}
        >
          {createPostMutation.isPending ? "Публикуем..." : "Опубликовать"}
        </button>

        {createPostMutation.isError && (
          <p role="alert">Не удалось опубликовать запись. Попробуйте ещё раз.</p>
        )}
      </form>

      <Status isLoading={isLoading} isError={isError}>
        {data?.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </Status>
    </Box>
  );
}
