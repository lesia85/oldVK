import type { Photo } from "../types";
const baseUrl: string = import.meta.env.VITE_API_URL ?? "/api";

async function checkResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || "Ошибка запроса " + response.status);
  }
  return response.json() as Promise<T>;
}
export async function getPhotos(userId: string) {
  return checkResponse<Photo[]>(await fetch(baseUrl + "/photos?userId=" + encodeURIComponent(userId)));
}
export async function uploadPhoto(file: File) {
  const body = new FormData();
  body.append("photo", file);
  // Content-Type браузер добавляет сам вместе с границей multipart.
  // Пользователя определяет сессионная cookie.
  return checkResponse<Photo>(await fetch(baseUrl + "/photos", {
    method: "POST",
    credentials: "include",
    body,
  }));
}

export async function deletePhoto(
  photoId: string,
  currentUserId: string,
): Promise<void> {
  const response = await fetch(
    baseUrl + "/photos/" + encodeURIComponent(photoId),
    {
      method: "DELETE",
      credentials: "include",
      headers: {
        "x-demo-user": currentUserId,
      },
    },
  );

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));

    throw new Error(
      data.error || "Не удалось удалить фотографию.",
    );
  }
}