import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getFriends, searchUsers } from "../api";
import { Box } from "../components/Box/Box";
import { Status } from "../components/Status/Status";
import { UserRow } from "../components/UserRow/UserRow";
import { useUserStore } from "../store/userStore";
import styles from "./FriendsPage.module.css";

export function FriendsPage() {
  const currentUser = useUserStore((state) => state.currentUser);

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim());
  const isSearching = deferredQuery.length >= 2;

  // Загружаем список друзей текущего пользователя.
  const {
    data: friends,
    isLoading: friendsLoading,
    isError: friendsError,
  } = useQuery({
    queryKey: ["friends", currentUser?.id],
    queryFn: () => getFriends(currentUser!.id),
    enabled: Boolean(currentUser),
  });

  // Ищем людей только тогда, когда введено хотя бы два символа.
  const {
    data: searchResults,
    isLoading: searchLoading,
    isError: searchError,
  } = useQuery({
    queryKey: ["users", "search", currentUser?.id, deferredQuery],
    queryFn: () => searchUsers(deferredQuery),
    enabled: isSearching && Boolean(currentUser),
  });

  const friendIds = new Set((friends ?? []).map((friend) => friend.id));

  const foundFriends = (searchResults ?? []).filter((user) =>
    friendIds.has(user.id),
  );

  const foundOtherUsers = (searchResults ?? []).filter(
    (user) => !friendIds.has(user.id),
  );

  const isLoading = friendsLoading || (isSearching && searchLoading);
  const isError = friendsError || (isSearching && searchError);

  return (
    <Box title="Друзья">
      {!currentUser && (
        <p>
          <Link to="/login">Войдите в аккаунт</Link>, чтобы видеть друзей и
          заявки.
        </p>
      )}
      <div className={styles.search}>
        <input
          className={styles.searchInput}
          type="search"
          placeholder="Начни вводить имя или фамилию..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Поиск друзей и людей"
        />
      </div>

      <Status isLoading={isLoading} isError={isError}>
        {!isSearching ? (
          <>
            <h3 className={styles.sectionTitle}>
              Мои друзья ({friends?.length ?? 0})
            </h3>

            {friends && friends.length > 0 ? (
              friends.map((user) => <UserRow key={user.id} user={user} />)
            ) : (
              <p className={styles.empty}>Пока здесь нет друзей.</p>
            )}
          </>
        ) : searchResults && searchResults.length > 0 ? (
          <>
            <h3 className={styles.sectionTitle}>
              Друзья ({foundFriends.length})
            </h3>

            {foundFriends.length > 0 ? (
              foundFriends.map((user) => (
                <UserRow key={user.id} user={user} />
              ))
            ) : (
              <p className={styles.empty}>Среди совпадений друзей нет.</p>
            )}

            <div className={styles.separator} />

            <h3 className={styles.sectionTitle}>
              Остальные люди ({foundOtherUsers.length})
            </h3>

            {foundOtherUsers.length > 0 ? (
              foundOtherUsers.map((user) => (
                <UserRow key={user.id} user={user} />
              ))
            ) : (
              <p className={styles.empty}>Других совпадений нет.</p>
            )}
          </>
        ) : (
          <p className={styles.empty}>
            Ничего не найдено. Попробуй изменить запрос.
          </p>
        )}
      </Status>
    </Box>
  );
}
