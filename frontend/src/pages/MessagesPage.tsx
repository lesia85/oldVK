import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Box } from "../components/Box/Box";
import { useQuery } from "@tanstack/react-query";
import { getUsers } from "../api";
import { useUserStore } from "../store/userStore";
import { useRealtime } from "../realtime/RealtimeContext";
import { formatDate, fullName } from "../utils/format";
import styles from "./Social.module.css";

export function MessagesPage() {
  const myId = useUserStore((state) => state.currentUser?.id);
  const { messages, onlineIds, connected, sendMessage } = useRealtime();
  const [params, setParams] = useSearchParams();
  const users = useQuery({ queryKey: ["users"], queryFn: getUsers });
  const people = (users.data ?? []).filter((user) => user.id !== myId);
  const friend = people.find((user) => user.id === params.get("to")) ?? people[0];
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  if (!myId)
    return (
      <Box title="Сообщения">
        <p>
          <Link to="/login">Войдите в аккаунт</Link>, чтобы писать сообщения.
        </p>
      </Box>
    );
  if (users.isLoading)
    return (
      <Box title="Сообщения">
        <p>Загрузка...</p>
      </Box>
    );
  if (users.isError)
    return (
      <Box title="Сообщения">
        <p role="alert">Не удалось загрузить пользователей.</p>
      </Box>
    );
  if (!friend)
    return (
      <Box title="Сообщения">
        <p>Нет собеседников.</p>
      </Box>
    );
  const friendId = friend.id;
  const dialog = messages.filter(
    (m) =>
      (m.from === myId && m.to === friendId) || (m.from === friendId && m.to === myId),
  );

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setError("");
    setSending(true);
    try {
      await sendMessage(friendId, text);
      setText("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Ошибка отправки.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Box title="Сообщения">
      <p className={styles.muted} role="status">
        {connected ? "Подключено к серверу" : "Нет подключения к серверу"}
      </p>
      <label className={styles.label}>
        Собеседник
        <select
          value={friendId}
          onChange={(event) => {
            setParams({ to: event.target.value });
            setError("");
          }}
        >
          {people.map((user) => (
            <option key={user.id} value={user.id}>
              {fullName(user)}
            </option>
          ))}
        </select>
      </label>
      <p>
        {fullName(friend)} —{" "}
        <span className={onlineIds.includes(friendId) ? styles.online : styles.muted}>
          {onlineIds.includes(friendId) ? "онлайн" : "не в сети"}
        </span>
      </p>
      <div className={styles.dialog} aria-label="История сообщений" aria-live="polite">
        {dialog.length === 0 && <p className={styles.muted}>Сообщений пока нет.</p>}
        {dialog.map((message) => (
          <div
            key={message.id}
            className={message.from === myId ? styles.mine : styles.message}
          >
            <strong>{message.from === myId ? "Вы" : fullName(friend)}</strong>
            <p>{message.text}</p>
            <small>{formatDate(message.createdAt)}</small>
          </div>
        ))}
      </div>
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.label}>
          Текст сообщения
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={1000}
            rows={3}
            required
          />
        </label>
        <button
          className={styles.button}
          disabled={!connected || sending || !text.trim()}
          type="submit"
        >
          Отправить
        </button>
      </form>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Box>
  );
}
