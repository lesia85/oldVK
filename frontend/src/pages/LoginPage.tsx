// страница входа, пока форма только внешний вид и ничего не отправляет
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Box } from "../components/Box/Box";
import styles from "./AuthForm.module.css";

export function LoginPage() {
  // preventDefault отменяет обычную отправку формы, иначе страница перезагрузится
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
  }

  return (
    <Box title="Вход">
      <p className={styles.hint}>Авторизация пока не подключена. Используйте выбор демо-пользователя в шапке.</p>
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.label}>
          Почта
          <input
            className={styles.input}
            type="email"
            name="email"
            autoComplete="email"
          />
        </label>
        <label className={styles.label}>
          Пароль
          <input
            className={styles.input}
            type="password"
            name="password"
            autoComplete="current-password"
          />
        </label>
        <button className={styles.button} type="submit" disabled>
          Войти
        </button>
      </form>
      <p className={styles.hint}>
        Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
      </p>
    </Box>
  );
}
