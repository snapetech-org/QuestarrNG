import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { authRoute } from "@/lib/routes";
import { loginDestination } from "@/lib/login-destination";
import { apiFetch, apiRequest, setBearerToken, throwIfResNotOk } from "./queryClient";
import { disconnectSocket } from "./socket";
import { useToast } from "@/hooks/use-toast";
import { ApiErrorDescription } from "@/components/ApiErrorDescription";

type User = {
  id: string;
  username: string;
};

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  login: (credentials: { username: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  needsSetup: boolean;
  checkSetup: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

type FetchUserError = Error & { status?: number };

/**
 * Auth is primarily cookie-based (httpOnly JWT cookie set by the server on
 * login/setup, sent automatically via credentials: "include"). This runs
 * once, synchronously, before anything else in AuthProvider mounts: it
 * migrates a session that logged in before this change (localStorage-token
 * only, no cookie yet) into an in-memory bearer token for the current tab.
 * The persistent token is removed in a layout effect after commit and before
 * React Query starts its auth requests. New logins never write here again.
 */
function migrateLegacyLocalStorageToken(): string | null {
  const legacyToken = localStorage.getItem("token");
  if (legacyToken) {
    setBearerToken(legacyToken);
  } else {
    // Deterministically reset the in-memory bearer token on every mount
    // (rather than only ever setting it), so a stale value from a prior
    // AuthProvider instance -- e.g. across remounts, or between tests --
    // can never leak into a session that has no legacy token to migrate.
    setBearerToken(null);
  }
  return legacyToken;
}

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Runs during render, before any child effect (including React Query's
  // own fetch-triggering effects) can fire -- see
  // migrateLegacyLocalStorageToken's doc comment for why that ordering
  // matters. Guarded by a ref (rather than a useState lazy initializer) so
  // a second render of this same component instance -- e.g. under
  // React.StrictMode's dev-only double-invocation -- can't run the
  // migration twice and clobber a just-migrated bearer token back to null.
  const migrationRanRef = useRef(false);
  const legacyTokenRef = useRef<string | null>(null);
  if (!migrationRanRef.current) {
    migrationRanRef.current = true;
    legacyTokenRef.current = migrateLegacyLocalStorageToken();
  }
  useEffect(() => {
    const legacyToken = legacyTokenRef.current;
    if (legacyToken && localStorage.getItem("token") === legacyToken) {
      localStorage.removeItem("token");
    }
    legacyTokenRef.current = null;
  }, []);

  const {
    isLoading: isCheckingSetup,
    error: setupCheckError,
    data: statusData,
  } = useQuery({
    queryKey: ["/api/auth/status"],
    queryFn: async () => {
      const res = await apiFetch("/api/auth/status");
      await throwIfResNotOk(res);
      return await res.json();
    },
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    staleTime: 60000, // Cache for 1 minute to avoid excessive checks
    refetchOnMount: "always",
  });

  // Derive needsSetup from query data
  useEffect(() => {
    if (statusData) {
      setNeedsSetup(!statusData.hasUsers);
    }
  }, [statusData]);

  const { isLoading: isFetchingUser, data: meData } = useQuery({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      // No Authorization header needed for the common case -- the httpOnly
      // auth cookie is sent automatically. apiFetch also attaches an
      // in-memory bearer token here if migrateLegacyLocalStorageToken found
      // one for this tab.
      const res = await apiFetch("/api/auth/me");

      if (res.ok) {
        return await res.json();
      }

      if (res.status === 401 || res.status === 403) {
        setBearerToken(null);
        // Drop every other cached query (stale authenticated data from a
        // prior session) but deliberately spare "/api/auth/status" and this
        // query itself -- removing a query while its fetch is in flight
        // strands its observers (setup/config screens, the login button via
        // isFetchingUser) on an indefinite loading state instead of letting
        // them re-resolve once the fetch settles (to null, here).
        queryClient.removeQueries({
          predicate: (query) =>
            query.queryKey[0] !== "/api/auth/status" && query.queryKey[0] !== "/api/auth/me",
        });
        return null;
      }

      await throwIfResNotOk(res);
      return null;
    },
    // Always attempt this -- a valid session may exist purely via the
    // httpOnly cookie, with nothing for the client to check beforehand.
    retry: (failureCount, error) => {
      const status = (error as FetchUserError).status;
      if (typeof status === "number") {
        if (status === 401 || status === 403) return false;
        if (status < 500) return false;
      }
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    staleTime: 30000, // 30 seconds — re-validate session periodically
    refetchOnMount: "always", // Always re-validate on AuthProvider mount
  });

  // Derive user from query data so it stays in sync even when served from cache
  useEffect(() => {
    if (meData) {
      setUser(meData);
    } else if (meData === null) {
      setUser(null);
    }
  }, [meData]);

  const loginMutation = useMutation({
    mutationFn: async (credentials: { username: string; password: string }) => {
      const res = await apiRequest("POST", "/api/auth/login", credentials);
      const data = await res.json();
      // The server has already set the httpOnly auth + CSRF cookies; nothing
      // to store client-side. `data.token` is still returned for backward
      // compatibility with non-browser bearer clients, but the browser
      // client itself never persists it.
      //
      // Also clear any in-memory bearer token migrated from a pre-cookie
      // session (see migrateLegacyLocalStorageToken): the Authorization
      // header takes priority over the cookie on every subsequent request,
      // so a stale/invalid migrated bearer left in place would keep
      // clobbering this fresh, valid cookie session on every later
      // /api/auth/me check.
      setBearerToken(null);
      // Keep the "/api/auth/me" cache in step with the new session: cancel any
      // in-flight check first so a late 401 from before login can't land on
      // top and null the user out again.
      await queryClient.cancelQueries({ queryKey: ["/api/auth/me"] });
      queryClient.setQueryData(["/api/auth/me"], data.user);
      setUser(data.user);
    },
    onSuccess: () => {
      toast({ title: "Logged in successfully" });
      setLocation(loginDestination(window.location.search));
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: <ApiErrorDescription error={error} />,
        variant: "destructive",
      });
    },
  });

  const login = async (credentials: { username: string; password: string }) => {
    await loginMutation.mutateAsync(credentials);
  };

  const logout = async () => {
    // Wait for the server to actually clear the httpOnly session cookie
    // before dropping local state. If this fails (network error, 500,
    // etc.), the server-side session is still live, so acting as if we'd
    // logged out would let a later page load / auth/me check silently
    // restore it -- leave local state untouched and let the user retry.
    try {
      await apiRequest("POST", "/api/auth/logout");
    } catch (error) {
      toast({
        title: "Logout failed",
        description:
          error instanceof Error ? (
            <ApiErrorDescription error={error} />
          ) : (
            "Unable to reach the server. Please check your connection and try again."
          ),
        variant: "destructive",
      });
      return;
    }
    setBearerToken(null);
    disconnectSocket();
    setUser(null);
    queryClient.clear();
    setLocation("/login");
  };

  const checkSetup = async () => {
    await queryClient.invalidateQueries({ queryKey: ["/api/auth/status"] });
  };

  // Redirect logic
  useEffect(() => {
    if (isCheckingSetup || isFetchingUser) return;

    // Show error if setup check failed after retries
    if (setupCheckError) {
      toast({
        title: "Connection Error",
        description: "Unable to connect to the server. Please check your connection and refresh.",
        variant: "destructive",
      });
      return;
    }

    // Fall back to meData directly: on the render where isFetchingUser first flips to
    // false, the "derive user" effect above hasn't flushed its setUser call yet, so
    // `user` can still be stale. Reading meData here avoids acting on that stale value.
    const isAuthenticated = !!(user ?? meData);

    const authPage = authRoute(location);
    if (needsSetup && authPage !== "setup") {
      setLocation("/setup");
    } else if (!needsSetup && !isAuthenticated && !authPage) {
      const target = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      setLocation(`/login?next=${encodeURIComponent(target)}`);
    } else if (isAuthenticated && authPage === "login") {
      setLocation(loginDestination(window.location.search));
    } else if (isAuthenticated && authPage === "setup") {
      setLocation("/");
    }
  }, [
    user,
    meData,
    needsSetup,
    location,
    setLocation,
    isCheckingSetup,
    isFetchingUser,
    setupCheckError,
    toast,
  ]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading: isCheckingSetup || isFetchingUser || loginMutation.isPending,
        login,
        logout,
        needsSetup,
        checkSetup,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Optional account for views that also render outside the signed-in app. */
export function useCurrentUser() {
  return useContext(AuthContext)?.user ?? null;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
