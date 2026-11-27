import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = apiClient.getToken();
      if (token) {
        try {
          const profile = await apiClient.getCurrentUser();
          setUser(profile);
        } catch (err) {
          console.error("Token verification failed:", err);
          apiClient.removeToken();
          setUser(null);
        }
      }
      setLoading(false);
    };
    initAuth();
  }, []);

  const login = async (email, password) => {
    const data = await apiClient.login(email, password);
    setUser(data.user);
    return data;
  };

  const register = async (userData) => {
    return await apiClient.register(userData);
  };

  const logout = async () => {
    await apiClient.logout();
    setUser(null);
  };

  // Helper for presentations: quickly switch demo accounts
  const quickSwitch = async (role) => {
    const demoAccounts = {
      admin: { email: 'admin@library.edu', password: 'password123' },
      librarian: { email: 'sarah.librarian@library.edu', password: 'password123' },
      member: { email: 'aarav.sharma@student.edu', password: 'password123' }
    };
    const creds = demoAccounts[role];
    if (creds) {
      await login(creds.email, creds.password);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, quickSwitch }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
