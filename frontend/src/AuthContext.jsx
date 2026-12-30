import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { clearStoredToken, getStoredToken, setStoredToken } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [token, setToken] = useState(() => getStoredToken());
    const [user, setUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(Boolean(getStoredToken()));

    const clearSession = useCallback(() => {
        clearStoredToken();
        setToken("");
        setUser(null);
    }, []);

    useEffect(() => {
        let active = true;

        async function verifySession() {
            const existingToken = getStoredToken();
            if (!existingToken) {
                if (active) {
                    setUser(null);
                    setAuthLoading(false);
                }
                return;
            }

            try {
                const { data } = await api.get("/api/auth/me");
                if (active && data?.valid && data?.user) {
                    setToken(existingToken);
                    setUser(data.user);
                } else if (active) {
                    clearSession();
                }
            } catch {
                if (active) {
                    clearSession();
                }
            } finally {
                if (active) {
                    setAuthLoading(false);
                }
            }
        }

        verifySession();

        const handleUnauthorized = () => {
            clearSession();
        };
        window.addEventListener("jansaathi:unauthorized", handleUnauthorized);

        return () => {
            active = false;
            window.removeEventListener("jansaathi:unauthorized", handleUnauthorized);
        };
    }, [clearSession]);

    const applySession = useCallback((nextToken, nextUser) => {
        setStoredToken(nextToken);
        setToken(nextToken);
        setUser(nextUser);
    }, []);

    const loginCitizen = useCallback(async (identifier, password) => {
        const { data } = await api.post("/api/auth/citizen/login", { identifier, password });
        applySession(data.token, data.user);
        return data;
    }, [applySession]);

    const registerCitizen = useCallback(async ({ name, email, phone, password }) => {
        const { data } = await api.post("/api/auth/citizen/register", {
            name,
            email,
            phone,
            password
        });
        applySession(data.token, data.user);
        return data;
    }, [applySession]);

    const loginOfficer = useCallback(async (identifier, password) => {
        const { data } = await api.post("/api/auth/officer/login", { identifier, password });
        applySession(data.token, data.user || data.officer);
        return data;
    }, [applySession]);

    const registerOfficer = useCallback(async ({
        name,
        email,
        phone,
        employeeId,
        department,
        password,
        registrationCode
    }) => {
        const { data } = await api.post("/api/auth/officer/register", {
            name,
            email,
            phone,
            employeeId,
            department,
            password,
            registrationCode
        });
        applySession(data.token, data.user || data.officer);
        return data;
    }, [applySession]);

    const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
        const { data } = await api.post("/api/auth/password/change", {
            currentPassword,
            newPassword
        });
        return data;
    }, []);

    const logout = useCallback(async () => {
        try {
            if (token) {
                await api.post("/api/auth/logout");
            }
        } catch {
            // Stateless logout still proceeds locally
        } finally {
            clearSession();
        }
    }, [token, clearSession]);

    const value = {
        user,
        token,
        authLoading,
        isAuthenticated: Boolean(token && user),
        isOfficer: Boolean(user && user.role === "officer"),
        isCitizen: Boolean(user && user.role === "citizen"),
        loginCitizen,
        registerCitizen,
        loginOfficer,
        registerOfficer,
        changePassword,
        logout
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return ctx;
}
