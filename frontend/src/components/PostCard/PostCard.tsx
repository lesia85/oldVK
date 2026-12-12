// одна запись на стене или в ленте
import { Link } from "react-router-dom";
import type { FeedPost } from "../../types";
import { formatDate, fullName } from "../../utils/format";
import { Avatar } from "../Avatar/Avatar";
import styles from "./PostCard.module.css";

interface PostCardProps {
  post: FeedPost;
}

export function PostCard({ post }: PostCardProps) {
  const name = fullName(post.author);
  return (
    <article className={styles.post}>
      <Avatar id={post.author.id} name={post.author.firstName} />
      <div className={styles.main}>
        <Link to={"/id/" + post.author.id} className={styles.author}>
          {name}
        </Link>
        <p className={styles.text}>{post.text}</p>
        <div className={styles.footer}>
          {/* time с атрибутом dateTime помогает браузерам и поисковикам понять дату */}
          <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
          <span>Нравится {post.likes}</span>
          <span>Комментарии {post.comments}</span>
        </div>
      </div>
    </article>
  );
}
