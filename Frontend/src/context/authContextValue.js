import { createContext } from 'react';

// Separated from AuthContext.jsx so Fast Refresh only inspects component exports
export const AuthContext = createContext(null);
