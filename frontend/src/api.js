import axios from "axios";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");
const TOKEN_STORAGE_KEY = "jansaathi_token";
const LEGACY_TOKEN_KEY = "officerToken";

export function getStoredToken() {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY) || "";
}

export function setStoredToken(token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem("citizenUser");
}

export function clearStoredToken() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem("citizenUser");
}

const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 25000,
    headers: {
        "Content-Type": "application/json"
    }
});

api.interceptors.request.use((config) => {
    const token = getStoredToken();
    if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const requestUrl = error.config?.url || "";
        const isAuthLoginCall =
            requestUrl.includes("/api/auth/login") ||
            requestUrl.includes("/api/auth/register") ||
            requestUrl.includes("/citizen/login") ||
            requestUrl.includes("/citizen/register") ||
            requestUrl.includes("/officer/login") ||
            requestUrl.includes("/officer/register");

        if (status === 401 && !isAuthLoginCall && getStoredToken()) {
            clearStoredToken();
            window.dispatchEvent(new CustomEvent("jansaathi:unauthorized"));
        }
        return Promise.reject(error);
    }
);

export default api;
export { API_BASE_URL };
