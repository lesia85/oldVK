import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { io } from "socket.io-client";
import type { Socket } from "socket.io-client";
import type { Message, Notification } from "../types";

interface State {
  messages: Message[];
  notifications: Notification[];
}
interface Reply {
  ok: boolean;
  error?: string;
}
interface Realtime extends State {
  connected: boolean;
  onlineIds: string[];
  sendMessage: (to: string, text: string) => Promise<void>;
  markRead: () => Promise<void>;
}
const Context = createContext<Realtime | null>(null);

export function useRealtime() {
  const context = useContext(Context);
  if (!context) throw new Error("RealtimeProvider не подключен");
  return context;
}

// Одно подключение на весь сайт, даже когда пользователь меняет страницу.
export function RealtimeProvider({
  userId,
  children,
}: {
  userId: string | null;
  children: ReactNode;
}) {
  const [state, setState] = useState<State>({ messages: [], notifications: [] });
  const [connected, setConnected] = useState(false);
  const [onlineIds, setOnlineIds] = useState<string[]>([]);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // Гость не подключается: сервер пускает только активную сессию.
    // Обычные тесты интерфейса тоже не требуют запущенного сервера.
    if (!userId || import.meta.env.MODE === "test") return;
    const socket = io({ auth: { userId }, withCredentials: true, autoConnect: false });
    socketRef.current = socket;
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => {
      setConnected(false);
      setOnlineIds([]);
    });
    socket.on("connect_error", () => setConnected(false));
    socket.on("state", (data: State) => setState(data));
    socket.on("online", (ids: string[]) => setOnlineIds(ids));
    socket.connect();
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [userId]);

  async function sendEvent(event: string, ...args: unknown[]) {
    const socket = socketRef.current;
    if (!socket?.connected) throw new Error("Нет подключения к серверу.");
    const reply: Reply = await socket.timeout(5000).emitWithAck(event, ...args);
    if (!reply.ok) throw new Error(reply.error || "Ошибка сервера.");
  }

  return (
    <Context.Provider
      value={{
        ...state,
        connected,
        onlineIds,
        sendMessage: (to, text) => sendEvent("message:send", { to, text }),
        markRead: () => sendEvent("notifications:read"),
      }}
    >
      {children}
    </Context.Provider>
  );
}
