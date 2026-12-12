// страница для несуществующих адресов
import { Link } from "react-router-dom";
import { Box } from "../components/Box/Box";

export function NotFoundPage() {
  return (
    <Box title="Страница не найдена">
      <p>Такой страницы нет.</p>
      <p>
        <Link to="/feed">Перейти к новостям</Link>
      </p>
    </Box>
  );
}
