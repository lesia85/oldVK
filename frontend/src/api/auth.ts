// Вход, регистрация и выход работают через сессионную cookie.
import { apiGet, apiPost } from "./client";
import type { User } from "../types";

export function getMe() {
  return apiGet<User>("/auth/me");
}

export function login(loginValue: string, password: string) {
  return apiPost<{ user: User }>("/auth/login", {
    login: loginValue,
    password,
  });
}

export interface RegisterData {
  email: string;
  username?: string;
  password: string;
  firstName: string;
  lastName: string;
}

export function register(data: RegisterData) {
  return apiPost<{ user: User }>("/auth/register", data);
}

export function logout() {
  return apiPost<void>("/auth/logout");
}
