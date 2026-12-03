// Who is logged in, plus the unread alert count for the sidebar. Refreshed on every page change.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from './api.js';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [state, setState] = useState({ user: null, unread: 0, ready: false });
  const location = useLocation();

  const refresh = useCallback(async () => {
    try {
      const s = await api.get('/session');
      setState({ user: s.user, unread: s.unread, ready: true });
    } catch {
      setState({ user: null, unread: 0, ready: true });
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh, location.pathname]);

  return <SessionContext.Provider value={{ ...state, refresh }}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);

export const isStaff = (user) => !!user && (user.role === 'STAFF' || user.role === 'ADMIN');
