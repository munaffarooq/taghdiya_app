import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

type User = { id: string; email: string; full_name: string; role: string; phone?: string };

const AuthCtx = createContext<any>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem('token');
      const u = await AsyncStorage.getItem('user');
      if (t && u) { setToken(t); setUser(JSON.parse(u)); }
      setReady(true);
    })();
  }, []);

  const persist = async (t: string, u: User) => {
    await AsyncStorage.setItem('token', t);
    await AsyncStorage.setItem('user', JSON.stringify(u));
    setToken(t); setUser(u);
  };

  const api = async (path: string, opts: any = {}) => {
    const headers: any = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const r = await fetch(`${BASE}/api${path}`, { ...opts, headers,
      body: opts.body ? (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body)) : undefined });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.detail || 'Request failed');
    return data;
  };

  const login = async (email: string, password: string) => {
    const d = await api('/auth/login', { method: 'POST', body: { email, password } });
    await persist(d.access_token, d.user);
    return d.user;
  };

  const register = async (payload: any) => {
    const d = await api('/auth/register', { method: 'POST', body: payload });
    await persist(d.access_token, d.user);
    return d.user;
  };

  const logout = async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    setUser(null); setToken(null);
  };

  const refreshUser = async () => {
    if (!token) return null;
    try {
      const u = await api('/auth/me');
      if (u && u.id) {
        await AsyncStorage.setItem('user', JSON.stringify(u));
        setUser(u);
        return u;
      }
    } catch (_e) { /* ignore */ }
    return null;
  };

  return <AuthCtx.Provider value={{ user, token, ready, login, register, logout, api, refreshUser }}>{children}</AuthCtx.Provider>;
};

export const useAuth = () => useContext(AuthCtx);
