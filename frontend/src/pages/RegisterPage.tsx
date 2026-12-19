// форма регистрации: после успешного ответа сервер сам создаёт сессию
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { register } from "../api/auth";
import { useUserStore } from "../store/userStore";
import { afterAuthRedirect } from "../utils/redirect";
import { Box } from "../components/Box/Box";
import styles from "./AuthForm.module.css";

export function RegisterPage() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const setCurrentUser = useUserStore((state) => state.setCurrentUser);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  // Сохраняем адрес, с которого гость попал на форму регистрации.
  const redirectTo = afterAuthRedirect(location.state);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);

    try {
      const response = await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        ...(username.trim() ? { username: username.trim() } : {}),
        password,
      });
      setCurrentUser(response.user);
      queryClient.clear();
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Не удалось зарегистрироваться.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Box title="Регистрация">
      <p className={styles.hint}>Пароль должен содержать не менее 8 символов.</p>
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.label}>
          Имя
          <input
            className={styles.input}
            type="text"
            name="firstName"
            autoComplete="given-name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            required
          />
        </label>
        <label className={styles.label}>
          Фамилия
          <input
            className={styles.input}
            type="text"
            name="lastName"
            autoComplete="family-name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            required
          />
        </label>
        <label className={styles.label}>
          Почта
          <input
            className={styles.input}
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className={styles.label}>
          Логин
          <input
            className={styles.input}
            type="text"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="необязательно, 3–30 символов"
            minLength={3}
            maxLength={30}
            pattern="[a-zA-Z0-9_-]{3,30}"
            title="Латинские буквы, цифры, _ или -"
          />
        </label>
        <label className={styles.label}>
          Пароль
          <input
            className={styles.input}
            type="password"
            name="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
          />
        </label>
        <button className={styles.button} type="submit" disabled={pending}>
          {pending ? "Регистрируем..." : "Зарегистрироваться"}
        </button>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </form>
      <p className={styles.hint}>
        Уже есть аккаунт?{" "}
        <Link to="/login" state={location.state}>
          Войти
        </Link>
      </p>
    </Box>
  );
}
