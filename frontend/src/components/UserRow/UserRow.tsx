// строка со списком людей, используется в друзьях
import { Link } from "react-router-dom";
import type { User } from "../../types";
import { fullName } from "../../utils/format";
import { Avatar } from "../Avatar/Avatar";
import styles from "./UserRow.module.css";

interface UserRowProps {
  user: User;
}

export function UserRow({ user }: UserRowProps) {
  return (
    <div className={styles.row}>
      <Avatar id={user.id} name={user.firstName} size={56} />
      <div>
        <Link to={"/id/" + user.id} className={styles.name}>
          {fullName(user)}
        </Link>
        <div className={styles.city}>{user.city}</div>
        <div className={user.online ? styles.online : styles.offline}>
          {user.online ? "онлайн" : "был(а) недавно"}
        </div>
      </div>
    </div>
  );
}
