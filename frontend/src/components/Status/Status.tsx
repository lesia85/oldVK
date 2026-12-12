// короткие сообщения о загрузке и ошибке, чтобы не повторять их на каждой странице
import type { ReactNode } from "react";

interface StatusProps {
  isLoading: boolean;
  isError: boolean;
  children: ReactNode;
}

export function Status({ isLoading, isError, children }: StatusProps) {
  if (isLoading) {
    return <p>Загрузка...</p>;
  }
  if (isError) {
    return <p role="alert">Не удалось загрузить данные.</p>;
  }
  return <>{children}</>;
}
