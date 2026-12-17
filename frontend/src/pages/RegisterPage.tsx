// страница регистрации, пока форма только внешний вид и ничего не отправляет
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Box } from "../components/Box/Box";
import styles from "./AuthForm.module.css";

export function RegisterPage() {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
  }

  return (
    <Box title="Регистрация">
      <p className={styles.hint}>Авторизация пока не подключена. Используйте выбор демо-пользователя в шапке.</p>
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.label}>
          Имя
          <input
            className={styles.input}
            type="text"
            name="firstName"
            autoComplete="given-name"
          />
        </label>
        <label className={styles.label}>
          Фамилия
          <input
            className={styles.input}
            type="text"
            name="lastName"
            autoComplete="family-name"
          />
        </label>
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
            autoComplete="new-password"
          />
        </label>
        <button className={styles.button} type="submit" disabled>
          Зарегистрироваться
        </button>
      </form>
      <p className={styles.hint}>
        Уже есть аккаунт? <Link to="/login">Войти</Link>
      </p>
    </Box>
  );
}
