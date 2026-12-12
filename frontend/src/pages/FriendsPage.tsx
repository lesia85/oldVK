// страница "Друзья"
import { useQuery } from "@tanstack/react-query";
import { getFriends } from "../api";
import { Box } from "../components/Box/Box";
import { Status } from "../components/Status/Status";
import { UserRow } from "../components/UserRow/UserRow";
import { useUserStore } from "../store/userStore";

export function FriendsPage() {
  // пока вход не сделан, показываются друзья пользователя с id 1
  const currentUser = useUserStore((state) => state.currentUser);
  const myId = currentUser ? currentUser.id : "1";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["friends", myId],
    queryFn: () => getFriends(myId),
  });

  return (
    <Box title={"Друзья" + (data ? " (" + data.length + ")" : "")}>
      <Status isLoading={isLoading} isError={isError}>
        {data?.map((user) => (
          <UserRow key={user.id} user={user} />
        ))}
      </Status>
    </Box>
  );
}
