"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { nativeStorage, isNative } from "@/lib/native";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  medicalId?: any;
  batteryThreshold?: number;
  createdAt?: string;
}

export interface SignInCredentials {
  email?: string;
  phone?: string;
  password?: string;
  pin?: string;
}

export interface SignUpCredentials {
  name: string;
  email: string;
  phone?: string;
  password?: string;
  isAdult?: boolean;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (credentials: SignInCredentials) => Promise<{ success: boolean; error?: string }>;
  signUp: (credentials: SignUpCredentials) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = "saathsure_token";
const REFRESH_KEY = "saathsure_refresh";
const USER_KEY = "saathsure_user";

// Helper for cookie operations (client-side)
function setCookie(name: string, value: string, maxAgeSeconds: number) {
  if (typeof document !== "undefined") {
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax`;
  }
}

function deleteCookie(name: string) {
  if (typeof document !== "undefined") {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
}

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(^|;\\s*)(" + name + ")=([^;]*)"));
  return match ? decodeURIComponent(match[3]) : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize and verify session on mount
  const checkSession = useCallback(async () => {
    setIsLoading(true);
    try {
      // Clean up any legacy mock or stale cached user data
      deleteCookie("saathsure_mock_user");
      await nativeStorage.remove(USER_KEY);
      if (typeof window !== "undefined") {
        localStorage.removeItem(USER_KEY);
      }

      // 1. Check native storage or cookie
      let accessToken = await nativeStorage.get(TOKEN_KEY);
      if (!accessToken) {
        accessToken = getCookie("saathsure_access");
      }
      const refreshTokenHint =
        (await nativeStorage.get(REFRESH_KEY)) || getCookie("saathsure_refresh");
      const hasSessionHint = getCookie("saathsure_has_session") === "1";

      // Skip unauthenticated /api/auth/me round-trip when no tokens or session hint exist
      if (!accessToken && !refreshTokenHint && !hasSessionHint) {
        setUser(null);
        setIsLoading(false);
        return;
      }

      // If we have an access token or cookie, verify with /api/auth/me
      const headers: Record<string, string> = {};
      if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
      }

      const res = await fetch("/api/auth/me", {
        method: "GET",
        headers,
      });

      if (res.ok) {
        const json = await res.json();
        if (json?.data?.user) {
          setUser(json.data.user);
          setIsLoading(false);
          return;
        }
      }

      // If not authenticated or expired, attempt refresh if we have a refresh token
      const refreshToken = (await nativeStorage.get(REFRESH_KEY)) || getCookie("saathsure_refresh");
      if (refreshToken) {
        try {
          const refreshRes = await fetch("/api/auth/refresh", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refreshToken }),
          });

          if (refreshRes.ok) {
            const refreshData = await refreshRes.json();
            const newAccess = refreshData?.data?.accessToken;
            const newRefresh = refreshData?.data?.refreshToken;

            if (newAccess) {
              await nativeStorage.set(TOKEN_KEY, newAccess);
              setCookie("saathsure_access", newAccess, 15 * 60);
            }
            if (newRefresh) {
              await nativeStorage.set(REFRESH_KEY, newRefresh);
              setCookie("saathsure_refresh", newRefresh, 7 * 24 * 60 * 60);
            }

            // Retry fetching profile
            const profileRes = await fetch("/api/auth/me", {
              headers: { Authorization: `Bearer ${newAccess}` },
            });
            if (profileRes.ok) {
              const profileJson = await profileRes.json();
              if (profileJson?.data?.user) {
                setUser(profileJson.data.user);
                setIsLoading(false);
                return;
              }
            }
          }
        } catch {
          // Refresh failed
        }
      }

      // No valid session
      setUser(null);
    } catch (err) {
      console.warn("[AuthProvider] Session verification error:", err);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const signIn = async (credentials: SignInCredentials): Promise<{ success: boolean; error?: string }> => {
    try {
      setIsLoading(true);

      const rawIdentifier = (credentials.phone || credentials.email || "").trim();
      const email = rawIdentifier.includes("@")
        ? rawIdentifier.toLowerCase()
        : rawIdentifier;
      const password = credentials.password || credentials.pin || "";

      // Ensure mock user cookie is purged
      deleteCookie("saathsure_mock_user");

      // Set up 10-second timeout controller to prevent hanging
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      // Call real login endpoint
      let res: Response;
      try {
        res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const data = await res.json().catch(() => ({}));

      if (res.ok && data?.success && data?.data?.user) {
        const loggedUser = data.data.user;
        const tokens = data.data.tokens;

        setUser(loggedUser);

        // Store tokens in native storage (Hardware Keystore/Keychain if native)
        if (tokens?.accessToken) {
          try {
            await nativeStorage.set(TOKEN_KEY, tokens.accessToken);
          } catch {}
          setCookie("saathsure_access", tokens.accessToken, 15 * 60);
        }
        if (tokens?.refreshToken) {
          try {
            await nativeStorage.set(REFRESH_KEY, tokens.refreshToken);
          } catch {}
          setCookie("saathsure_refresh", tokens.refreshToken, 7 * 24 * 60 * 60);
        }

        return { success: true };
      }

      return { success: false, error: data?.message || "Invalid credentials" };
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return {
          success: false,
          error: "Login request timed out. Please check your network connection and try again.",
        };
      }
      console.warn("[AuthProvider] Login network error:", err);
      return { success: false, error: err.message || "Network error. Please try again." };
    } finally {
      setIsLoading(false);
    }
  };

  const signUp = async (credentials: SignUpCredentials): Promise<{ success: boolean; error?: string }> => {
    try {
      setIsLoading(true);

      // Ensure mock user cookie is purged
      deleteCookie("saathsure_mock_user");

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: credentials.name.trim(),
          email: credentials.email.trim().toLowerCase(),
          phone: credentials.phone?.trim() || undefined,
          password: credentials.password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data?.success && data?.data?.user) {
        const newUser = data.data.user;
        const tokens = data.data.tokens;

        setUser(newUser);

        if (tokens?.accessToken) {
          try {
            await nativeStorage.set(TOKEN_KEY, tokens.accessToken);
          } catch {}
          setCookie("saathsure_access", tokens.accessToken, 15 * 60);
        }
        if (tokens?.refreshToken) {
          try {
            await nativeStorage.set(REFRESH_KEY, tokens.refreshToken);
          } catch {}
          setCookie("saathsure_refresh", tokens.refreshToken, 7 * 24 * 60 * 60);
        }

        return { success: true };
      }

      // Check validation error array
      if (data?.errors) {
        const firstField = Object.keys(data.errors)[0];
        const errorMsg = data.errors[firstField]?.[0] || data.message || "Registration failed";
        return { success: false, error: errorMsg };
      }

      return { success: false, error: data?.message || "Registration failed" };
    } catch (err: any) {
      console.warn("[AuthProvider] Sign up network error:", err);
      return { success: false, error: err.message || "Network error during registration" };
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async () => {
    setIsLoading(true);
    try {
      const refreshToken = (await nativeStorage.get(REFRESH_KEY)) || getCookie("saathsure_refresh");
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => {});

      // Clear tokens and stored secure state
      await nativeStorage.remove(TOKEN_KEY);
      await nativeStorage.remove(REFRESH_KEY);
      await nativeStorage.remove(USER_KEY);
      await nativeStorage.remove("saathsure_pin");
      await nativeStorage.remove("saathsure_duress_pin");
      await nativeStorage.remove("saathsure_app_lock_pin");

      // Clear all cached user data from localStorage (preserve only theme preference)
      if (typeof window !== "undefined") {
        try {
          const keysToRemove: string[] = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k !== "saathsure_theme") {
              keysToRemove.push(k);
            }
          }
          keysToRemove.forEach((k) => localStorage.removeItem(k));
          sessionStorage.clear();
        } catch {}
      }

      deleteCookie("saathsure_access");
      deleteCookie("saathsure_refresh");
      deleteCookie("saathsure_has_session");
      deleteCookie("saathsure_mock_user");
      deleteCookie("saathsure_disclaimer_accepted");

      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = async () => {
    await checkSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        signIn,
        signUp,
        signOut,
        refreshUser,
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
