import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface UserData {
  id?: string;
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
}

interface AuthContextType {
  user: UserData | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (
    token: string,
    user: UserData
  ) => void;
  logout: () => void;
}

const AuthContext =
  createContext<AuthContextType | undefined>(
    undefined,
  );

const TOKEN_KEY = "access_token";
const USER_KEY = "auth_user";

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [token, setToken] =
    useState<string | null>(() =>
      localStorage.getItem(TOKEN_KEY),
    );

  const [user, setUser] =
    useState<UserData | null>(() => {
      const raw =
        localStorage.getItem(USER_KEY);

      if (!raw) {
        return null;
      }

      try {
        return JSON.parse(raw) as UserData;
      } catch {
        localStorage.removeItem(USER_KEY);
        return null;
      }
    });

  const [loading, setLoading] =
    useState(false);

  const login = (
    newToken: string,
    newUser: UserData,
  ) => {
    if (!newToken) {
      throw new Error(
        "Authentication token is missing.",
      );
    }

    localStorage.setItem(
      TOKEN_KEY,
      newToken,
    );

    localStorage.setItem(
      USER_KEY,
      JSON.stringify(newUser),
    );

    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    setLoading(false);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token),
      loading,
      login,
      logout,
    }),
    [user, token, loading],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context =
    useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider",
    );
  }

  return context;
}