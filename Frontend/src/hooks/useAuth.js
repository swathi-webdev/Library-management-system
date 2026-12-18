import { useContext } from 'react';
import { AuthContext } from '../context/authContextValue';

/**
 * Custom hook exposing authenticated admin user state, login, and logout actions.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
