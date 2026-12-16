// общий каркас сайта, синяя шапка, левое меню и место для страницы
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useUserStore } from "../../store/userStore";
import { useQueryClient } from "@tanstack/react-query";
import { logout } from "../../api/auth";
import { fullName } from "../../utils/format";
import { RealtimeProvider, useRealtime } from "../../realtime/RealtimeContext";
import styles from "./Layout.module.css";

// функция для NavLink, она добавляет класс active к ссылке открытой страницы
function linkClass({ isActive }: { isActive: boolean }): string {
  return isActive ? styles.link + " " + styles.active : (styles.link ?? "");
}

export function Layout() {
  const currentUser = useUserStore((state) => state.currentUser);

  return (
    // Пользователя определяет сессия на сервере, демо-выбора больше нет.
    <RealtimeProvider key={currentUser?.id ?? "guest"} userId={currentUser?.id ?? null}>
      <LayoutContent />
    </RealtimeProvider>
  );
}

function LayoutContent() {
  const currentUser = useUserStore((state) => state.currentUser);
  const setCurrentUser = useUserStore((state) => state.setCurrentUser);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { notifications } = useRealtime();
  const unread = notifications.filter((n) => !n.read).length;
  const myId = currentUser?.id;

  async function handleLogout() {
    try {
      await logout();
    } finally {
      setCurrentUser(null);
      // Кэш может содержать лайки и данные другого пользователя.
      queryClient.clear();
      navigate("/login");
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/feed" className={styles.logo}>
            oldVK
          </Link>
          {currentUser ? (
            <div className={styles.account}>
              <Link to={"/id/" + currentUser.id} className={styles.accountName}>
                {fullName(currentUser)}
              </Link>
              <button className={styles.logout} type="button" onClick={handleLogout}>
                Выйти
              </button>
            </div>
          ) : (
            <div className={styles.account}>
              <Link to="/login" className={styles.enter}>
                Войти
              </Link>
              <Link to="/register" className={styles.enter}>
                Регистрация
              </Link>
            </div>
          )}
        </div>
      </header>

      <div className={styles.body}>
        <nav className={styles.menu} aria-label="Главное меню">
          <NavLink to={myId ? "/id/" + myId : "/login"} className={linkClass}>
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
