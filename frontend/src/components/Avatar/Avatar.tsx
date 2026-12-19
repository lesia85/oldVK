// квадратная аватарка с первой буквой имени, пока настоящих фото нет
import styles from "./Avatar.module.css";

interface AvatarProps {
  id: string;
  name: string;
  size?: number;
}

// несколько спокойных цветов, подходящий выбирается по id пользователя
const colors = ["#5181b8", "#6e9a62", "#b8845a", "#8a6bb0", "#b85a6e"];

export function Avatar({ id, name, size = 50 }: AvatarProps) {
  const color =
    colors[
      Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % colors.length
    ];
  return (
    // aria-hidden прячет декоративный блок от скринридеров, имя и так написано рядом
    <div
      className={styles.avatar}
      style={{ width: size, height: size, background: color, fontSize: size / 2 }}
      aria-hidden="true"
    >
      {name.charAt(0)}
    </div>
  );
}
