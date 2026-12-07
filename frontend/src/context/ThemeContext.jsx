import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

// Light / dark mode, saved in localStorage
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('inv_theme') || 'light');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('inv_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
