// страница профиля /id/:id, данные человека и его стена
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { getFriends, getUser, getUserPosts } from "../../api";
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

  const user = useQuery({ queryKey: ["user", userId], queryFn: () => getUser(userId) });
  const wall = useQuery({
    queryKey: ["wall", userId, currentUser?.id],
    queryFn: () => getUserPosts(userId, currentUser!.id),
    enabled: Boolean(userId && currentUser),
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
            <Box title={"Друзья " + (friends.data ? friends.data.length : "")}>
              <ul className={styles.friendList}>
                {friends.data?.map((friend) => (
                  <li key={friend.id}>{friend.firstName}</li>
                ))}
              </ul>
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
                {photos.data?.length === 0 && (
                  <p>Фотографий пока нет.</p>
                )}

                <div className={styles.photos}>
                  {photos.data?.slice(0, 4).map((photo) => (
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
