// белый блок с серым заголовком, из таких блоков состоят страницы старого ВК
import type { ReactNode } from "react";
import styles from "./Box.module.css";

interface BoxProps {
  title?: string;
  children: ReactNode;
}

export function Box({ title, children }: BoxProps) {
  return (
    <section className={styles.box}>
      {title && <h2 className={styles.title}>{title}</h2>}
      <div className={styles.inner}>{children}</div>
    </section>
  );
}
