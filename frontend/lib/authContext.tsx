"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

import { SupportedLanguage } from "./languages";
import { forgetTabPractice } from "@/lib/dictation/tabOwner";
import { API_BASE } from './apiBase.ts';
import { COOKIE_AUTH } from './authToken.ts';
import { installApiFetch } from './apiFetch.ts';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  goal?: number;
  currentLanguage?: SupportedLanguage;
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  currentLanguage: SupportedLanguage;
  switchLanguage: (lang: SupportedLanguage) => Promise<boolean>;
  login: (email: string, password: string, rememberMe: boolean) => Promise<{ success: boolean; error?: string }>;
  register: (name: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

/**
 * How long the page waits for the backend to confirm the saved sign-in before carrying on with the saved profile.
 * Without a limit, a slow or asleep backend leaves the whole site on a spinner.
 */
const SESSION_CHECK_TIMEOUT_MS = 8000;

// In cookie mode every call to the API must carry the login cookie and no placeholder token (see apiFetch.ts).
if (typeof window !== 'undefined' && COOKIE_AUTH) installApiFetch(API_BASE);

/** The token this browser holds, or null. In cookie mode there is none: the httpOnly cookie is the login. */
function storedToken(): string | null {
  if (typeof window === 'undefined' || COOKIE_AUTH) return null;
  return localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
}

/** Keeps who is signed in (and, in classic mode, the token) where this browser keeps it: for good, or until the tab closes. */
function persistLogin(tokenValue: string | undefined, profile: unknown, remember: boolean) {
  const keep = remember ? localStorage : sessionStorage;
  const drop = remember ? sessionStorage : localStorage;
  if (!COOKIE_AUTH && tokenValue) keep.setItem('accessToken', tokenValue);
  keep.setItem('user', JSON.stringify(profile));
  drop.removeItem('accessToken');
  drop.removeItem('user');
  localStorage.setItem('rememberMe', remember ? 'true' : 'false');
}

/** An older version of the app kept the login token in storage. Hand it to the server for a cookie, then forget it. */
async function adoptStoredLogin(): Promise<void> {
  const legacy = localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken');
  if (!legacy) return;
  try {
    const res = await fetch(`${API_BASE}/api/auth/session`, { method: 'POST', headers: { Authorization: `Bearer ${legacy}` }, credentials: 'include' });
    if (res.ok || res.status === 401) {
      localStorage.removeItem('accessToken');
      sessionStorage.removeItem('accessToken');
    }
  } catch {
    // offline: try again next time
  }
}

function fetchWithTimeout(url: string, init: RequestInit, ms = SESSION_CHECK_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  // Clear all auth storage & caches
  const clearAuthStorage = useCallback(() => {
    if (typeof window === "undefined") return;
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");
    localStorage.removeItem("rememberMe");
    // Clear any legacy insecure password keys
    localStorage.removeItem("rememberedPassword");
    localStorage.removeItem("rememberedAccounts");
    sessionStorage.removeItem("accessToken");
    sessionStorage.removeItem("user");
    // the lesson left open in this tab is the person's who is leaving
    forgetTabPractice(sessionStorage);
  }, []);

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [currentLanguage, setCurrentLanguage] = useState<SupportedLanguage>('en');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize state from storage after mounting to prevent hydration errors
  useEffect(() => {
    if (typeof window !== "undefined") {
      // First check if token is in URL (from Google Auth redirect)
      const urlParams = new URLSearchParams(window.location.search);
      const urlToken = urlParams.get("token");
      
      const cameBackFromGoogle = urlParams.get("login_success") === "true";
      if (urlToken && !COOKIE_AUTH) localStorage.setItem("accessToken", urlToken);
      if (urlToken || cameBackFromGoogle) {
        // Remove token from URL for security
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      const initialToken = storedToken();
      setToken(initialToken);

      try {
        const storedUser = localStorage.getItem("user") || sessionStorage.getItem("user");
        setUser(storedUser ? JSON.parse(storedUser) : null);
      } catch {
        setUser(null);
      }

      const savedLang = localStorage.getItem("studyforward_lang") as SupportedLanguage;
      if (savedLang && ["en", "th", "ko", "zh", "ja"].includes(savedLang)) {
        setCurrentLanguage(savedLang);
      }

      // Classic mode: loading only while a stored token is being checked. Cookie mode: while a saved profile (or a
      // return from Google) says somebody is probably signed in; a visitor with neither is checked quietly in the background.
      const likelySignedIn = !!(localStorage.getItem("user") || sessionStorage.getItem("user")) || cameBackFromGoogle;
      setIsLoading(COOKIE_AUTH ? likelySignedIn : !!initialToken);
    }
  }, []);

  // Switch learning language handler
  const switchLanguage = useCallback(async (lang: SupportedLanguage): Promise<boolean> => {
    setCurrentLanguage(lang);
    if (typeof window !== "undefined") {
      localStorage.setItem("studyforward_lang", lang);
    }

    if (user) {
      const updatedUser: AuthUser = { ...user, currentLanguage: lang };
      setUser(updatedUser);
      if (typeof window !== "undefined") {
        if (localStorage.getItem("user")) {
          localStorage.setItem("user", JSON.stringify(updatedUser));
        } else if (sessionStorage.getItem("user")) {
          sessionStorage.setItem("user", JSON.stringify(updatedUser));
        }
      }
    }

    const activeToken = storedToken();

    if (activeToken || COOKIE_AUTH) {
      try {
        await fetch(`${API_BASE}/api/auth/current-language`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
          },
          credentials: "include",
          body: JSON.stringify({ language: lang }),
        });
      } catch (err) {
        console.error("Failed to sync currentLanguage to backend:", err);
      }
    }

    return true;
  }, [user]);

  // Sync user's stored language if provided by backend
  useEffect(() => {
    if (user?.currentLanguage && ["en", "th", "ko", "zh", "ja"].includes(user.currentLanguage)) {
      setCurrentLanguage(user.currentLanguage);
      if (typeof window !== "undefined") {
        localStorage.setItem("studyforward_lang", user.currentLanguage);
      }
    }
  }, [user?.currentLanguage]);

  // Validate active session against backend
  const refreshSession = useCallback(async () => {
    if (typeof window === "undefined") return;
    const activeToken = storedToken();
    if (!activeToken && !COOKIE_AUTH) {
      setUser(null);
      setToken(null);
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/auth/me`, {
        method: "GET",
        headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
        credentials: "include",
      });

      if (res.ok) {
        const userData: AuthUser = await res.json();
        setUser(userData);
        setToken(activeToken);
        if (COOKIE_AUTH) persistLogin(undefined, userData, localStorage.getItem("rememberMe") !== "false");
        if (userData.currentLanguage && ["en", "th", "ko", "zh", "ja"].includes(userData.currentLanguage)) {
          setCurrentLanguage(userData.currentLanguage);
          localStorage.setItem("studyforward_lang", userData.currentLanguage);
        }
      } else {
        // Token expired or invalid
        clearAuthStorage();
        setUser(null);
        setToken(null);
      }
    } catch {
      // In offline / network glitch, fallback to locally stored user profile
      try {
        const storedUser = localStorage.getItem("user") || sessionStorage.getItem("user");
        if (storedUser) {
          setUser(JSON.parse(storedUser));
          setToken(activeToken);
        }
      } catch {
        clearAuthStorage();
      }
    } finally {
      setIsLoading(false);
    }
  }, [clearAuthStorage]);

  useEffect(() => {
    let isCancelled = false;
    if (typeof window === "undefined") return;
    if (!COOKIE_AUTH && !storedToken()) {
      return;
    }

    (COOKIE_AUTH ? adoptStoredLogin() : Promise.resolve())
      .then(() => {
        const activeToken = storedToken();
        return fetchWithTimeout(`${API_BASE}/api/auth/me`, {
          method: "GET",
          headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
          credentials: "include",
        }).then((res) => ({ res, activeToken }));
      })
      .then(async ({ res, activeToken }) => {
        if (isCancelled) return;
        if (res.ok) {
          const userData: AuthUser = await res.json();
          setUser(userData);
          setToken(activeToken);
          if (COOKIE_AUTH) persistLogin(undefined, userData, localStorage.getItem("rememberMe") !== "false");
          if (userData.currentLanguage && ["en", "th", "ko", "zh", "ja"].includes(userData.currentLanguage)) {
            setCurrentLanguage(userData.currentLanguage);
            localStorage.setItem("studyforward_lang", userData.currentLanguage);
          }
        } else {
          clearAuthStorage();
          setUser(null);
          setToken(null);
        }
      })
      .catch(() => {
        // Keep offline user on network failure
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [clearAuthStorage]);

  // Login handler
  const login = async (email: string, password: string, rememberMe: boolean) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim().toLowerCase(), password, rememberMe }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const errorMsg = Array.isArray(data?.message) ? data.message[0] : data?.message;
        return { success: false, error: errorMsg || "Email hoặc mật khẩu không chính xác." };
      }

      const receivedToken: string | undefined = data.accessToken;
      const receivedUser: AuthUser = data.user;

      if (receivedUser.currentLanguage && ["en", "th", "ko", "zh", "ja"].includes(receivedUser.currentLanguage)) {
        setCurrentLanguage(receivedUser.currentLanguage);
        localStorage.setItem("studyforward_lang", receivedUser.currentLanguage);
      }

      // Storage strategy based on rememberMe
      persistLogin(receivedToken, receivedUser, rememberMe);

      setUser(receivedUser);
      setToken(COOKIE_AUTH ? null : (receivedToken ?? null));

      return { success: true };
    } catch {
      return { success: false, error: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại." };
    }
  };

  // Register handler
  const register = async (name: string, email: string, password: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const errorMsg = Array.isArray(data?.message) ? data.message[0] : data?.message;
        return { success: false, error: errorMsg || "Đăng ký không thành công. Vui lòng thử lại." };
      }

      const receivedToken: string | undefined = data.accessToken;
      const receivedUser: AuthUser = data.user;

      persistLogin(receivedToken, receivedUser, true);

      setUser(receivedUser);
      setToken(COOKIE_AUTH ? null : (receivedToken ?? null));

      return { success: true };
    } catch {
      return { success: false, error: "Không thể kết nối đến máy chủ. Vui lòng thử lại." };
    }
  };

  // Logout handler
  const logout = async () => {
    const activeToken = storedToken();
    try {
      if (activeToken || COOKIE_AUTH) {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: "POST",
          headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
          credentials: "include",
        });
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      clearAuthStorage();
      setUser(null);
      setToken(null);
      router.push("/login");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isAdmin: user?.role === 'admin',
        isLoading,
        currentLanguage,
        switchLanguage,
        login,
        register,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
