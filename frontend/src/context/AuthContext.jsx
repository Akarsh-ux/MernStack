import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios.js';

const AuthContext = createContext(null);

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('inv_user')) || null;
  } catch {
    return null;
  }
};

// Holds the logged-in user and provides login / register / logout
export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [loading, setLoading] = useState(true);

  const saveUser = (u) => {
    localStorage.setItem('inv_user', JSON.stringify(u));
    setUser(u);
  };

  const clearSession = () => {
    localStorage.removeItem('inv_token');
    localStorage.removeItem('inv_user');
    setUser(null);
  };

  // On page load, confirm the saved token is still valid with the server
  useEffect(() => {
    const token = localStorage.getItem('inv_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then(({ data }) => saveUser(data.data.user))
      .catch(clearSession)
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startSession = (data) => {
    localStorage.setItem('inv_token', data.token);
    saveUser(data.user);
    return data.user;
  };

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    return startSession(data.data);
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    return startSession(data.data);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Even if the request fails, the local session is still cleared
    }
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, isAdmin: user?.role === 'admin', saveUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
