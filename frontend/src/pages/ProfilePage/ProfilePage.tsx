// страница профиля /id/:id, данные человека и его стена
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  acceptFriendRequest,
  cancelFriendRequest,
  getFriends,
  getIncomingFriendRequests,
  getOutgoingFriendRequests,
  getUser,
  getUserFollowers,
  getUserPosts,
  removeFriend,
  sendFriendRequest,
  unfollowUser,
} from "../../api";
import { Avatar } from "../../components/Avatar/Avatar";
import { Box } from "../../components/Box/Box";
import { PostCard } from "../../components/PostCard/PostCard";
import { Status } from "../../components/Status/Status";
import { fullName } from "../../utils/format";
import { useRealtime } from "../../realtime/RealtimeContext";
import styles from "./ProfilePage.module.css";
import { getPhotos } from "../../api/photos";
import { useUserStore } from "../../store/userStore";

export function ProfilePage() {
  // useParams достает из адреса значение после /id/
  const { id } = useParams();
  const userId = id ?? "";
  const currentUser = useUserStore((state) => state.currentUser);
  const { onlineIds, connected } = useRealtime();


  const queryClient = useQueryClient();

  // Проверяем отношения с владельцем профиля.
  const myFriends = useQuery({
    queryKey: ["friends", currentUser?.id],
    queryFn: () => getFriends(currentUser!.id),
    enabled: Boolean(currentUser && userId !== currentUser.id),
  });

  const followers = useQuery({
    queryKey: ["followers", userId],
    queryFn: () => getUserFollowers(userId),
    enabled: Boolean(userId),
  });

  const incomingRequests = useQuery({
    queryKey: ["friendRequests", "incoming", currentUser?.id],
    queryFn: () => getIncomingFriendRequests(),
    enabled: Boolean(currentUser && userId !== currentUser.id),
  });

  const outgoingRequests = useQuery({
    queryKey: ["friendRequests", "outgoing", currentUser?.id],
    queryFn: () => getOutgoingFriendRequests(),
    enabled: Boolean(currentUser && userId !== currentUser.id),
  });

  const isFriend = myFriends.data?.some((friend) => friend.id === userId);
  const isFollowing = followers.data?.some(
    (follower) => follower.id === currentUser?.id,
  );
  const hasIncomingRequest = incomingRequests.data?.some(
    (request) => request.user.id === userId,
  );
  const hasOutgoingRequest = outgoingRequests.data?.some(
    (request) => request.user.id === userId,
  );

  const refreshRelationships = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["friends"] }),
      queryClient.invalidateQueries({ queryKey: ["friendRequests"] }),
      queryClient.invalidateQueries({ queryKey: ["followers"] }),
      queryClient.invalidateQueries({ queryKey: ["following"] }),
    ]);
  };

  const sendRequestMutation = useMutation({
    mutationFn: () => sendFriendRequest(userId),
    onSuccess: refreshRelationships,
  });

  const acceptRequestMutation = useMutation({
    mutationFn: () => acceptFriendRequest(userId),
    onSuccess: refreshRelationships,
  });

  const cancelRequestMutation = useMutation({
    mutationFn: () => cancelFriendRequest(userId),
    onSuccess: refreshRelationships,
  });

  const removeFriendMutation = useMutation({
    mutationFn: () => removeFriend(userId),
    onSuccess: refreshRelationships,
  });

  // Отписка от пользователя.
  const unfollowMutation = useMutation({
    mutationFn: () => unfollowUser(userId),
    onSuccess: refreshRelationships,
  });

  const user = useQuery({ queryKey: ["user", userId], queryFn: () => getUser(userId) });
  const wall = useQuery({
    queryKey: ["wall", userId, currentUser?.id],
    queryFn: () => getUserPosts(userId),
    enabled: Boolean(userId),
  });
  const friends = useQuery({
    queryKey: ["friends", userId],
    queryFn: () => getFriends(userId),
  });
  const photos = useQuery({
  queryKey: ["photos", userId],
  queryFn: () => getPhotos(userId),
  retry: false,
});

  return (
    <Status isLoading={user.isLoading} isError={user.isError}>
      {user.data && (
        <div className={styles.layout}>
          <aside className={styles.side}>
            <Avatar id={user.data.id} name={user.data.firstName} size={150} />
            <Link to={"/messages?to=" + userId} className={styles.button}>
              Написать сообщение
            </Link>
            {currentUser && currentUser.id !== userId && (
              <div className={styles.relationshipActions}>
                {isFriend ? (
                  <button
                    className={styles.actionButton}
                    onClick={() => removeFriendMutation.mutate()}
                    disabled={removeFriendMutation.isPending}
                  >
                    {removeFriendMutation.isPending ? "Удаляем..." : "Удалить из друзей"}
                  </button>
                ) : hasIncomingRequest ? (
                  <>
                    <button
                      className={styles.actionButton}
                      onClick={() => acceptRequestMutation.mutate()}
                      disabled={acceptRequestMutation.isPending}
                    >
                      {acceptRequestMutation.isPending ? "Принимаем..." : "Принять заявку"}
                    </button>
                    <button
                      className={styles.secondaryButton}
                      onClick={() => cancelRequestMutation.mutate()}
                      disabled={cancelRequestMutation.isPending}
                    >
                      Отклонить
                    </button>
                  </>
                ) : hasOutgoingRequest ? (
                  <button
                    className={styles.actionButton}
                    onClick={() => cancelRequestMutation.mutate()}
                    disabled={cancelRequestMutation.isPending}
                  >
                    Отменить заявку
                  </button>
                ) : isFollowing ? (
                  <>
                    <button
                      className={styles.actionButton}
                      onClick={() => sendRequestMutation.mutate()}
                      disabled={
                        sendRequestMutation.isPending ||
                        unfollowMutation.isPending
                      }
                    >
                      {sendRequestMutation.isPending
                        ? "Отправляем..."
                        : "Добавить в друзья"}
                    </button>

                    <button
                      className={styles.secondaryButton}
                      onClick={() => unfollowMutation.mutate()}
                      disabled={
                        unfollowMutation.isPending ||
                        sendRequestMutation.isPending
                      }
                    >
                      {unfollowMutation.isPending
                        ? "Отписываемся..."
                        : "Отписаться"}
                    </button>
                  </>
                ) : (
                  <button
                    className={styles.actionButton}
                    onClick={() => sendRequestMutation.mutate()}
                    disabled={sendRequestMutation.isPending}
                  >
                    {sendRequestMutation.isPending ? "Отправляем..." : "Добавить в друзья"}
                  </button>
                )}

                {(sendRequestMutation.isError ||
                    acceptRequestMutation.isError ||
                    cancelRequestMutation.isError ||
                    removeFriendMutation.isError ||
                    unfollowMutation.isError) && (
                  <p role="alert">
                    Не удалось выполнить действие. Попробуй ещё раз.
                  </p>
                )}
              </div>
            )}
            <Box title={"Друзья " + (friends.data ? friends.data.length : "")}>
              <ul className={styles.friendList}>
                {friends.data?.map((friend) => (
                  <li key={friend.id}>
                    <Link to={"/id/" + friend.id}>
                      {friend.firstName}
                    </Link>
                  </li>
                ))}
              </ul>
            </Box>
            <Box
              title={
                "Подписчики " +
                (followers.data ? followers.data.length : "")
              }
            >
              <Status
                isLoading={followers.isLoading}
                isError={followers.isError}
              >
                {followers.data?.length === 0 && (
                  <p>Подписчиков пока нет.</p>
                )}

                <ul className={styles.friendList}>
                  {followers.data?.map((follower) => (
                    <li key={follower.id}>
                      <Link to={"/id/" + follower.id}>
                        {follower.firstName}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Status>
            </Box>
          </aside>

          <div className={styles.main}>
            <Box>
              <h1 className={styles.name}>{fullName(user.data)}</h1>
              <p className={styles.status}>{user.data.status}</p>
              <p>{connected ? (onlineIds.includes(userId) ? "онлайн" : "не в сети") : "статус неизвестен"}</p>
              <dl className={styles.info}>
                <dt>Город</dt>
                <dd>{user.data.city}</dd>
                <dt>День рождения</dt>
                <dd>{user.data.birthDate ? new Date(user.data.birthDate).toLocaleDateString("ru-RU", { timeZone: "UTC" }) : "Не указана"}</dd>
              </dl>
            </Box>
            <Box title="Фотографии">
              <Status
                isLoading={photos.isLoading}
                isError={photos.isError}
              >
                {photos.data?.every(
                  (photo) => photo.available === false,
                ) && (
                  <p>Доступных фотографий пока нет.</p>
                )}

                <div className={styles.photos}>
                  {photos.data
                    ?.filter((photo) => photo.available !== false)
                    .slice(0, 4)
                    .map((photo) => (
                    <a
                      key={photo.id}
                      href={photo.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={photo.preview}
                        alt="Фотография пользователя"
                      />
                    </a>
                  ))}
                </div>
              </Status>
            </Box>
            <Box title="Стена">
              <Status isLoading={wall.isLoading} isError={wall.isError}>
                {wall.data?.length === 0 && <p>Записей пока нет.</p>}
                {wall.data?.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </Status>
            </Box>
          </div>
        </div>
      )}
    </Status>
  );
}
