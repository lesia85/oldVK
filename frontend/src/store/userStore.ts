// общее состояние приложения, пока тут только текущий пользователь
import { create } from "zustand";
import type { User } from "../types";

interface UserState {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
}

// create делает хранилище, а хук useUserStore позволяет читать его в компонентах
// сейчас пользователь пустой, после появления входа он будет заполняться
export const useUserStore = create<UserState>((set) => ({
  currentUser: null,
  setCurrentUser: (user) => set({ currentUser: user }),
}));
