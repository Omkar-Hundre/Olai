import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useThemeStore } from './themeStore';

export interface User {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  avatar: string | null;
  createdAt: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  setLoading: (loading: boolean) => void;
  login: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      
      setToken: (token) => {
        if (token) {
          localStorage.setItem('olai_token', token);
        } else {
          localStorage.removeItem('olai_token');
        }
        set({ token });
      },
      
      setLoading: (loading) => set({ isLoading: loading }),
      
      login: (user, token) => {
        localStorage.setItem('olai_token', token);
        localStorage.setItem('olai_user', JSON.stringify(user));
        set({ 
          user, 
          token, 
          isAuthenticated: true,
          isLoading: false,
        });
      },
      
      logout: () => {
        localStorage.removeItem('olai_token');
        localStorage.removeItem('olai_user');
        
        // Force dark mode on logout
        const { setTheme } = useThemeStore.getState();
        setTheme('dark');
        
        set({ 
          user: null, 
          token: null, 
          isAuthenticated: false,
          isLoading: false,
        });
      },
    }),
    {
      name: 'olai-auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

