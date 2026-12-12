// страница профиля /id/:id, данные человека и его стена
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { getFriends, getUser, getUserPosts } from "../../api";
import { Avatar } from "../../components/Avatar/Avatar";
import { Box } from "../../components/Box/Box";
import { PostCard } from "../../components/PostCard/PostCard";
import { Status } from "../../components/Status/Status";
import { fullName } from "../../utils/format";
import styles from "./ProfilePage.module.css";

export function ProfilePage() {
  // useParams достает из адреса значение после /id/
  const { id } = useParams();
  const userId = Number(id);

  const user = useQuery({ queryKey: ["user", userId], queryFn: () => getUser(userId) });
  const wall = useQuery({
    queryKey: ["wall", userId],
    queryFn: () => getUserPosts(userId),
  });
  const friends = useQuery({
    queryKey: ["friends", userId],
    queryFn: () => getFriends(userId),
  });

  return (
    <Status isLoading={user.isLoading} isError={user.isError}>
      {user.data && (
        <div className={styles.layout}>
          <aside className={styles.side}>
            <Avatar id={user.data.id} name={user.data.firstName} size={150} />
            <button type="button" className={styles.button}>
              Написать сообщение
            </button>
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
              <dl className={styles.info}>
                <dt>Город</dt>
                <dd>{user.data.city}</dd>
                <dt>День рождения</dt>
                <dd>{new Date(user.data.birthDate).toLocaleDateString("ru-RU")}</dd>
              </dl>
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
