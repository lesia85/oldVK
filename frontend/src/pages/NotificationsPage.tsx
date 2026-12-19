import { useState } from "react";
import { Link } from "react-router-dom";
import { Box } from "../components/Box/Box";
import { useRealtime } from "../realtime/RealtimeContext";
import { useUserStore } from "../store/userStore";
import { formatDate } from "../utils/format";
import styles from "./Social.module.css";

export function NotificationsPage() {
  const currentUser = useUserStore((state) => state.currentUser);
  const { notifications, connected, markRead } = useRealtime();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function readAll() {
    setError("");
    setLoading(true);
    try {
      await markRead();
    } catch {
      setError("Не удалось отметить уведомления.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Box title="Уведомления">
      {!currentUser && (
        <p>
          <Link to="/login">Войдите в аккаунт</Link>, чтобы видеть уведомления.
        </p>
      )}
      {currentUser && !connected && <p role="status">Нет подключения к серверу.</p>}
      <button
        className={styles.button}
        disabled={!connected || loading || !notifications.some((n) => !n.read)}
        onClick={readAll}
      >
        Отметить все прочитанными
      </button>
      {notifications.length === 0 && <p>Уведомлений пока нет.</p>}
      {[...notifications].reverse().map((n) => {
        return (
          <article key={n.id} className={n.read ? styles.message : styles.unread}>
            {n.link && n.link.startsWith("/") && !n.link.startsWith("//") ? (
              <Link to={n.link}>{n.title}</Link>
            ) : (
              <strong>{n.title}</strong>
            )}
            <p>{n.text}</p>
            <small>
              {formatDate(n.createdAt)} · {n.read ? "Прочитано" : "Новое"}
            </small>
          </article>
        );
      })}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Box>
  );
}
