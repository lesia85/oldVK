// страница "Новости", лента записей всех пользователей
import { useQuery } from "@tanstack/react-query";
import { getFeed } from "../api";
import { Box } from "../components/Box/Box";
import { PostCard } from "../components/PostCard/PostCard";
import { Status } from "../components/Status/Status";

export function FeedPage() {
  // useQuery сам делает запрос, кэширует результат и хранит флаги загрузки и ошибки
  const { data, isLoading, isError } = useQuery({ queryKey: ["feed"], queryFn: getFeed });

  return (
    <Box title="Новости">
      <Status isLoading={isLoading} isError={isError}>
        {data?.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </Status>
    </Box>
  );
}
