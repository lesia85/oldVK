import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createPost, getFeed, searchPosts } from "../api";
import { uploadPhoto } from "../api/photos";
import { Box } from "../components/Box/Box";
import { PostCard } from "../components/PostCard/PostCard";
import { Status } from "../components/Status/Status";
import { useUserStore } from "../store/userStore";

import styles from "./FeedPage.module.css";

const MAX_PHOTOS = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function FeedPage() {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState("");

  const currentUser = useUserStore((state) => state.currentUser);
  const queryClient = useQueryClient();

  const normalizedSearch = search.trim();

  const previews = useMemo(
    () =>
      selectedPhotos.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [selectedPhotos],
  );

  useEffect(() => {
    return () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [previews]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["feed", currentUser?.id],
    queryFn: () => getFeed(currentUser!.id),
    enabled: Boolean(currentUser) && normalizedSearch.length < 2,
  });

  const searchQuery = useQuery({
    queryKey: ["posts-search", normalizedSearch, currentUser?.id],
    queryFn: () => searchPosts(normalizedSearch, currentUser!.id),
    enabled: Boolean(currentUser) && normalizedSearch.length >= 2,
  });

  const createPostMutation = useMutation({
    mutationFn: async () => {
      const uploadedPhotos = [];

      for (const file of selectedPhotos) {
        const photo = await uploadPhoto(currentUser!.id, file);
        uploadedPhotos.push(photo);
      }

      return createPost(
        currentUser!.id,
        text.trim(),
        uploadedPhotos.map((photo) => photo.id),
      );
    },
    onSuccess: () => {
      setText("");
      setSelectedPhotos([]);
      setPhotoError("");
      queryClient.invalidateQueries({ queryKey: ["feed"] });
      queryClient.invalidateQueries({ queryKey: ["photos"] });
    },
  });

  const handlePhotoChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (selectedPhotos.length + files.length > MAX_PHOTOS) {
      setPhotoError("Можно прикрепить не более пяти фотографий.");
      return;
    }

    const invalidFile = files.find(
      (file) =>
        !ALLOWED_TYPES.includes(file.type) ||
        file.size > MAX_FILE_SIZE,
    );

    if (invalidFile) {
      setPhotoError(
        "Выберите JPG, PNG или WebP размером не более 5 МБ каждый.",
      );
      return;
    }

    setPhotoError("");
    setSelectedPhotos((previous) => [...previous, ...files]);
  };

  const removePhoto = (index: number) => {
    setSelectedPhotos((previous) =>
      previous.filter((_, photoIndex) => photoIndex !== index),
    );
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentUser || !text.trim() || createPostMutation.isPending) {
      return;
    }

    createPostMutation.mutate();
  };

  const isSearching = normalizedSearch.length >= 2;
  const posts = isSearching ? searchQuery.data : data;
  const loading = isSearching ? searchQuery.isLoading : isLoading;
  const error = isSearching ? searchQuery.isError : isError;

  return (
    <Box title="Новости">
      <input
        className={styles.search}
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Поиск публикаций..."
        disabled={!currentUser}
      />

      {isSearching && (
        <p>Результаты поиска: «{normalizedSearch}»</p>
      )}
      
      <form onSubmit={handleSubmit} className={styles.composer}>
        <textarea
          className={styles.textarea}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Что у вас нового?"
          rows={3}
          disabled={!currentUser || createPostMutation.isPending}
        />

        {!currentUser && (
          <p>Сначала выберите демо-пользователя в шапке страницы.</p>
        )}

        <div className={styles.actions}>
          <label className={styles.photoButton}>
            <span>＋ Добавить фото</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handlePhotoChange}
              disabled={!currentUser || createPostMutation.isPending}
            />
          </label>

          <button
            type="submit"
            className={styles.publishButton}
            disabled={
              !currentUser ||
              !text.trim() ||
              createPostMutation.isPending
            }
          >
            {createPostMutation.isPending ? "Публикуем..." : "Опубликовать"}
          </button>
        </div>

        {photoError && <p role="alert">{photoError}</p>}

        {previews.length > 0 && (
          <div className={styles.previews}>
            <p>Выбрано фотографий: {previews.length}</p>

            <div className={styles.previewList}>
              {previews.map((preview, index) => (
                <div key={`${preview.file.name}-${index}`}>
                  <img src={preview.url} alt={preview.file.name} />
                  <button
                    type="button"
                    onClick={() => removePhoto(index)}
                    disabled={createPostMutation.isPending}
                  >
                    Убрать
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {createPostMutation.isError && (
          <p role="alert">
            Не удалось опубликовать запись. Попробуйте ещё раз.
          </p>
        )}
      </form>

      <Status isLoading={loading} isError={error}>
        {posts?.length ? (
          posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))
        ) : (
          !loading && <p>Публикации не найдены.</p>
        )}
      </Status>
    </Box>
  );
}
