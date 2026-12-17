// общий каркас сайта, синяя шапка, левое меню и место для страницы
import { Link, NavLink, Outlet } from "react-router-dom";
import { useUserStore } from "../../store/userStore";
import { useQuery } from "@tanstack/react-query";
import { getUsers } from "../../api";
import { fullName } from "../../utils/format";
import { RealtimeProvider, useRealtime } from "../../realtime/RealtimeContext";
import styles from "./Layout.module.css";

// функция для NavLink, она добавляет класс active к ссылке открытой страницы
function linkClass({ isActive }: { isActive: boolean }): string {
  return isActive ? styles.link + " " + styles.active : (styles.link ?? "");
}

export function Layout() {
  // пока пользователь не входит в аккаунт, "Моя страница" ведет на профиль с id 1
  const currentUser = useUserStore((state) => state.currentUser);
  const myId = currentUser ? currentUser.id : "1";
  return <RealtimeProvider key={myId} userId={myId}><LayoutContent myId={myId} /></RealtimeProvider>;
}

function LayoutContent({ myId }: { myId: string }) {
  const setCurrentUser = useUserStore(state => state.setCurrentUser);
  const { notifications } = useRealtime();
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: getUsers });
  const users = usersQuery.data ?? [];
  const unread = notifications.filter(n => !n.read).length;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/feed" className={styles.logo}>
            oldVK
          </Link>
          <label className={styles.demo}>Демо-пользователь
            <select disabled={usersQuery.isLoading || usersQuery.isError} value={myId} onChange={event => setCurrentUser(users.find(user => user.id === event.target.value) ?? null)}>
              {users.length === 0 && <option value={myId}>{usersQuery.isError ? "БД недоступна" : "Загрузка..."}</option>}
              {users.map(user => <option key={user.id} value={user.id}>{fullName(user)}</option>)}
            </select>
          </label>
          <Link to="/login" className={styles.enter}>
            Войти
          </Link>
        </div>
      </header>

      <div className={styles.body}>
        <nav className={styles.menu} aria-label="Главное меню">
          <NavLink to={"/id/" + myId} className={linkClass}>
            Моя страница
          </NavLink>
          <NavLink to="/feed" className={linkClass}>
            Новости
          </NavLink>
          <NavLink to="/messages" className={linkClass}>
            Сообщения
          </NavLink>
          <NavLink to="/notifications" className={linkClass}>
            Уведомления{unread > 0 ? " (" + unread + ")" : ""}
          </NavLink>
          <NavLink to="/friends" className={linkClass}>
            Друзья
          </NavLink>
          <NavLink to="/photos" className={linkClass}>
            Фотографии
          </NavLink>
        </nav>

        {/* компонент Outlet это место, куда роутер подставляет выбранную страницу */}
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
