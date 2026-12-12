// общий каркас сайта, синяя шапка, левое меню и место для страницы
import { Link, NavLink, Outlet } from "react-router-dom";
import { useUserStore } from "../../store/userStore";
import styles from "./Layout.module.css";

// функция для NavLink, она добавляет класс active к ссылке открытой страницы
function linkClass({ isActive }: { isActive: boolean }): string {
  return isActive ? styles.link + " " + styles.active : (styles.link ?? "");
}

export function Layout() {
  // пока пользователь не входит в аккаунт, "Моя страница" ведет на профиль с id 1
  const currentUser = useUserStore((state) => state.currentUser);
  const myId = currentUser ? currentUser.id : 1;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/feed" className={styles.logo}>
            oldVK
          </Link>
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
