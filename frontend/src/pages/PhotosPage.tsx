import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Box } from "../components/Box/Box";
import { Status } from "../components/Status/Status";
import { useUserStore } from "../store/userStore";
import { getPhotos, uploadPhoto, deletePhoto } from "../api/photos";
import { formatDate } from "../utils/format";
import styles from "./Social.module.css";

export function PhotosPage() {
  const myId = useUserStore((state) => state.currentUser?.id);
  const queryClient = useQueryClient();
  const photos = useQuery({
    queryKey: ["photos", myId],
    queryFn: () => getPhotos(myId!),
    enabled: Boolean(myId),
    retry: false,
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setSuccess("");
    if (!myId) {
      setError("Войдите в аккаунт.");
      return;
    }
    if (!file) {
      setError("Выберите фотографию.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Размер фото не должен превышать 5 МБ.");
      return;
    }
    setUploading(true);
    try {
      await uploadPhoto(file);
      form.reset();
      setFile(null);
      setSuccess("Фотография загружена.");
      await queryClient.invalidateQueries({ queryKey: ["photos", myId] });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Ошибка загрузки.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(photoId: string) {
    if (!myId) {
      setError("Выберите пользователя.");
      return;
    }

    if (!window.confirm("Вы действительно хотите удалить фотографию?")) {
      return;
    }

    setError("");
    setSuccess("");
    setDeletingId(photoId);

    try {
      await deletePhoto(photoId);

      setSuccess("Фотография удалена.");

      await queryClient.invalidateQueries();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Ошибка удаления фотографии.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Box title="Мои фотографии">
      {!myId && (
        <p>
          <Link to="/login">Войдите в аккаунт</Link>, чтобы загружать фотографии.
        </p>
      )}
      <form className={styles.form} onSubmit={handleSubmit}>
        <label className={styles.label}>
          Выберите фотографию
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setError("");
              setSuccess("");
            }}
            disabled={uploading || !myId}
          />
        </label>
        <small>JPG, PNG или WebP, до 5 МБ.</small>
        <button
          className={styles.button}
          disabled={uploading || !file || !myId}
          type="submit"
        >
          {uploading ? "Загрузка..." : "Загрузить фото"}
        </button>
      </form>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {success && <p role="status">{success}</p>}
      <Status isLoading={photos.isLoading} isError={photos.isError}>
        {photos.data?.length === 0 && <p>Фотографий пока нет.</p>}

        <div className={styles.gallery}>
          {photos.data?.map((photo) => (
            <div key={photo.id} className={styles.photoCard}>
              {photo.available === false ? (
                <p role="status">Фотография недоступна.</p>
              ) : (
                <a
                  href={photo.url}
                  target="_blank"
                  rel="noreferrer"
                  title={formatDate(photo.createdAt)}
                >
                  <img src={photo.preview} alt="Загруженная фотография" />
                </a>
              )}

              <button
                type="button"
                className={styles.deleteButton}
                disabled={deletingId !== null || !myId}
                onClick={() => handleDelete(photo.id)}
              >
                {deletingId === photo.id ? "Удаление..." : "Удалить"}
              </button>
            </div>
          ))}
        </div>
      </Status>
    </Box>
  );
}
