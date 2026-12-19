// страница друзей, заявок в друзья, подписок и поиска пользователей
import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  acceptFriendRequest,
  cancelFriendRequest,
  getFollowing,
  getFriends,
  getIncomingFriendRequests,
  getOutgoingFriendRequests,
  searchUsers,
  sendFriendRequest,
  unfollowUser,
} from "../api";
import { Box } from "../components/Box/Box";
import { Status } from "../components/Status/Status";
import { UserRow } from "../components/UserRow/UserRow";
import { useUserStore } from "../store/userStore";
import styles from "./FriendsPage.module.css";

export function FriendsPage() {
  const currentUser = useUserStore((state) => state.currentUser);
  const queryClient = useQueryClient();

  const [query, setQuery] = useState("");
  // useDeferredValue откладывает обновление строки поиска, чтобы ввод в поле оставался плавным
  const deferredQuery = useDeferredValue(query.trim());
  const isSearching = deferredQuery.length >= 2;

  // загрузка списка друзей текущего пользователя
  const {
    data: friends,
    isLoading: friendsLoading,
    isError: friendsError,
  } = useQuery({
    queryKey: ["friends", currentUser?.id],
    queryFn: () => getFriends(currentUser!.id),
    enabled: Boolean(currentUser),
  });

  // загрузка входящих заявок в друзья
  const {
    data: incomingRequests,
    isLoading: incomingLoading,
    isError: incomingError,
  } = useQuery({
    queryKey: ["friendRequests", "incoming", currentUser?.id],
    queryFn: getIncomingFriendRequests,
    enabled: Boolean(currentUser),
  });

  // загрузка исходящих заявок в друзья
  const {
    data: outgoingRequests,
    isLoading: outgoingLoading,
    isError: outgoingError,
  } = useQuery({
    queryKey: ["friendRequests", "outgoing", currentUser?.id],
    queryFn: getOutgoingFriendRequests,
    enabled: Boolean(currentUser),
  });

  // загрузка списка подписок текущего пользователя
  const {
    data: following,
    isLoading: followingLoading,
    isError: followingError,
  } = useQuery({
    queryKey: ["following", currentUser?.id],
    queryFn: getFollowing,
    enabled: Boolean(currentUser),
  });

  // invalidateQueries помечает кэш устаревшим, чтобы списки друзей, заявок и подписок обновились с сервера
  async function refreshRelationships() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["friends"] }),
      queryClient.invalidateQueries({ queryKey: ["friendRequests"] }),
      queryClient.invalidateQueries({ queryKey: ["following"] }),
      queryClient.invalidateQueries({ queryKey: ["followers"] }),
    ]);
  }

  // принятие входящей заявки в друзья
  const acceptRequestMutation = useMutation({
    mutationFn: (requesterId: string) => acceptFriendRequest(requesterId),
    onSuccess: refreshRelationships,
  });

  // отклонение входящей или отмена исходящей заявки в друзья
  const cancelRequestMutation = useMutation({
    mutationFn: (targetId: string) => cancelFriendRequest(targetId),
    onSuccess: refreshRelationships,
  });

  // отправка новой заявки в друзья из результатов поиска
  const sendRequestMutation = useMutation({
    mutationFn: (targetId: string) => sendFriendRequest(targetId),
    onSuccess: refreshRelationships,
  });

  // отписка от пользователя
  const unfollowMutation = useMutation({
    mutationFn: (targetId: string) => unfollowUser(targetId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["following"] }),
        queryClient.invalidateQueries({ queryKey: ["followers"] }),
      ]);
    },
  });

  // поиск людей запускается, когда введено хотя бы два символа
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
  const incomingRequestIds = new Set(
    (incomingRequests ?? []).map((request) => request.user.id),
  );
  const outgoingRequestIds = new Set(
    (outgoingRequests ?? []).map((request) => request.user.id),
  );

  const foundFriends = (searchResults ?? []).filter((user) => friendIds.has(user.id));

  const foundOtherUsers = (searchResults ?? []).filter((user) => !friendIds.has(user.id));

  const isActionPending =
    acceptRequestMutation.isPending ||
    cancelRequestMutation.isPending ||
    sendRequestMutation.isPending;

  const hasRequestError =
    acceptRequestMutation.isError ||
    cancelRequestMutation.isError ||
    sendRequestMutation.isError;

  const isLoading = friendsLoading || (isSearching && searchLoading);
  const isError = friendsError || (isSearching && searchError);

  return (
    <Box title="Друзья">
      {!currentUser && (
        <p>
          <Link to="/login">Войдите в аккаунт</Link>, чтобы видеть друзей и заявки.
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

      {hasRequestError && (
        <p role="alert" className={styles.error}>
          Не удалось обновить заявку в друзья.
        </p>
      )}

      <Status isLoading={isLoading} isError={isError}>
        {!isSearching ? (
          <>
            {currentUser && (
              <>
                <h3 className={styles.sectionTitle}>
                  Входящие заявки ({incomingRequests?.length ?? 0})
                </h3>

                <Status isLoading={incomingLoading} isError={incomingError}>
                  {incomingRequests && incomingRequests.length > 0 ? (
                    incomingRequests.map((request) => (
                      <div key={request.id} className={styles.itemRow}>
                        <div className={styles.userCell}>
                          <UserRow user={request.user} />
                        </div>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.primaryButton}
                            onClick={() => acceptRequestMutation.mutate(request.user.id)}
                            disabled={isActionPending}
                          >
                            {acceptRequestMutation.isPending &&
                            acceptRequestMutation.variables === request.user.id
                              ? "Принятие..."
                              : "Принять"}
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => cancelRequestMutation.mutate(request.user.id)}
                            disabled={isActionPending}
                          >
                            Отклонить
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className={styles.empty}>Входящих заявок пока нет.</p>
                  )}
                </Status>

                <div className={styles.separator} />

                <h3 className={styles.sectionTitle}>
                  Исходящие заявки ({outgoingRequests?.length ?? 0})
                </h3>

                <Status isLoading={outgoingLoading} isError={outgoingError}>
                  {outgoingRequests && outgoingRequests.length > 0 ? (
                    outgoingRequests.map((request) => (
                      <div key={request.id} className={styles.itemRow}>
                        <div className={styles.userCell}>
                          <UserRow user={request.user} />
                        </div>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => cancelRequestMutation.mutate(request.user.id)}
                            disabled={isActionPending}
                          >
                            {cancelRequestMutation.isPending &&
                            cancelRequestMutation.variables === request.user.id
                              ? "Отмена..."
                              : "Отменить заявку"}
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className={styles.empty}>Исходящих заявок пока нет.</p>
                  )}
                </Status>

                <div className={styles.separator} />
              </>
            )}

            <h3 className={styles.sectionTitle}>Мои друзья ({friends?.length ?? 0})</h3>

            {friends && friends.length > 0 ? (
              friends.map((user) => <UserRow key={user.id} user={user} />)
            ) : (
              <p className={styles.empty}>Пока здесь нет друзей.</p>
            )}

            {currentUser && (
              <>
                <div className={styles.separator} />

                <h3 className={styles.sectionTitle}>
                  Мои подписки ({following?.length ?? 0})
                </h3>

                <Status isLoading={followingLoading} isError={followingError}>
                  {following && following.length > 0 ? (
                    following.map((user) => (
                      <div key={user.id} className={styles.itemRow}>
                        <div className={styles.userCell}>
                          <UserRow user={user} />
                        </div>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => unfollowMutation.mutate(user.id)}
                            disabled={unfollowMutation.isPending}
                          >
                            {unfollowMutation.isPending &&
                            unfollowMutation.variables === user.id
                              ? "Отписка..."
                              : "Отписаться"}
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className={styles.empty}>Пока здесь нет подписок.</p>
                  )}

                  {unfollowMutation.isError && (
                    <p role="alert" className={styles.error}>
                      Не удалось отписаться от пользователя.
                    </p>
                  )}
                </Status>
              </>
            )}
          </>
        ) : searchResults && searchResults.length > 0 ? (
          <>
            <h3 className={styles.sectionTitle}>Друзья ({foundFriends.length})</h3>

            {foundFriends.length > 0 ? (
              foundFriends.map((user) => <UserRow key={user.id} user={user} />)
            ) : (
              <p className={styles.empty}>Среди совпадений друзей нет.</p>
            )}

            <div className={styles.separator} />

            <h3 className={styles.sectionTitle}>
              Остальные люди ({foundOtherUsers.length})
            </h3>

            {foundOtherUsers.length > 0 ? (
              foundOtherUsers.map((user) => {
                const isSelf = currentUser?.id === user.id;
                const hasIncoming = incomingRequestIds.has(user.id);
                const hasOutgoing = outgoingRequestIds.has(user.id);

                return (
                  <div key={user.id} className={styles.itemRow}>
                    <div className={styles.userCell}>
                      <UserRow user={user} />
                    </div>
                    {currentUser && !isSelf && (
                      <div className={styles.actions}>
                        {hasIncoming ? (
                          <>
                            <button
                              type="button"
                              className={styles.primaryButton}
                              onClick={() => acceptRequestMutation.mutate(user.id)}
                              disabled={isActionPending}
                            >
                              Принять
                            </button>
                            <button
                              type="button"
                              className={styles.secondaryButton}
                              onClick={() => cancelRequestMutation.mutate(user.id)}
                              disabled={isActionPending}
                            >
                              Отклонить
                            </button>
                          </>
                        ) : hasOutgoing ? (
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => cancelRequestMutation.mutate(user.id)}
                            disabled={isActionPending}
                          >
                            Отменить заявку
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={styles.primaryButton}
                            onClick={() => sendRequestMutation.mutate(user.id)}
                            disabled={isActionPending}
                          >
                            {sendRequestMutation.isPending &&
                            sendRequestMutation.variables === user.id
                              ? "Отправка..."
                              : "Добавить в друзья"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <p className={styles.empty}>Других совпадений нет.</p>
            )}
          </>
        ) : (
          <p className={styles.empty}>Ничего не найдено. Попробуй изменить запрос.</p>
        )}
      </Status>
    </Box>
  );
}
