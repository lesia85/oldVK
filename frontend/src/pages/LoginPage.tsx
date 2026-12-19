// форма входа: почта или логин + пароль, данные уходят на /api/auth/login
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { login } from "../api/auth";
import { useUserStore } from "../store/userStore";
import { afterAuthRedirect } from "../utils/redirect";
import { Box } from "../components/Box/Box";
import styles from "./AuthForm.module.css";

export function LoginPage() {
  const [loginValue, setLoginValue] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const setCurrentUser = useUserStore((state) => state.setCurrentUser);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  // После входа возвращаем туда, куда гость шёл до перенаправления на /login.
  const redirectTo = afterAuthRedirect(location.state);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);

    try {
      const response = await login(loginValue, password);
      setCurrentUser(response.user);
      queryClient.clear();
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Не удалось войти.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Box title="Вход">
      <p className={styles.hint}>
        Введите почту или логин и пароль. Сессия сохранится в браузере.
      </p>
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.label}>
          Почта или логин
          <input
            className={styles.input}
            type="text"
            name="login"
            autoComplete="username"
            value={loginValue}
            onChange={(event) => setLoginValue(event.target.value)}
            required
          />
        </label>
        <label className={styles.label}>
          Пароль
          <input
            className={styles.input}
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        <button className={styles.button} type="submit" disabled={pending}>
          {pending ? "Входим..." : "Войти"}
        </button>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </form>
      <p className={styles.hint}>
        Нет аккаунта?{" "}
        <Link to="/register" state={location.state}>
          Зарегистрироваться
        </Link>
      </p>
    </Box>
  );
}
