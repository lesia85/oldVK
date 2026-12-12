// строка со списком людей, используется в друзьях
import { Link } from "react-router-dom";
import type { User } from "../../types";
import { fullName } from "../../utils/format";
import { Avatar } from "../Avatar/Avatar";
import { useRealtime } from "../../realtime/RealtimeContext";
import styles from "./UserRow.module.css";

interface UserRowProps {
  user: User;
}

export function UserRow({ user }: UserRowProps) {
  const { onlineIds, connected } = useRealtime();
  const online = onlineIds.includes(user.id);
  return (
    <div className={styles.row}>
      <Avatar id={user.id} name={user.firstName} size={56} />
      <div>
        <Link to={"/id/" + user.id} className={styles.name}>
          {fullName(user)}
        </Link>
        <div className={styles.city}>{user.city}</div>
        <div className={online ? styles.online : styles.offline}>
          {connected ? (online ? "онлайн" : "не в сети") : "статус неизвестен"}
        </div>
      </div>
    </div>
  );
}
