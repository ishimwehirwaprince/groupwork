import { createContext, useContext, useState, useEffect } from 'react';
import { INITIAL_USERS, INITIAL_HOUSES, INITIAL_ORDERS, INITIAL_MESSAGES } from '../data/mockData';
import { api } from '../services/api';

const AppContext = createContext();

// Re-export for backward compatibility
export { GOOGLE_ACCOUNTS } from '../data/googleAccounts';

function mapType(type) {
  if (type === 'admin')  return 'admin';
  if (type === 'seller') return 'seller';
  return 'customer';
}

function buildUser(backendUser, token, extras = {}) {
  return {
    id:           backendUser.id,
    name:         backendUser.name,
    email:        backendUser.email,
    phone:        backendUser.phone || '',
    location:     backendUser.location || '',
    role:         mapType(backendUser.type),
    avatar:       (backendUser.name || 'U').slice(0, 2).toUpperCase(),
    avatarColor:  backendUser.type === 'admin' ? '#dc2626'
                : backendUser.type === 'seller' ? '#2563eb' : '#16a34a',
    status:       'active',
    joined:       backendUser.createdAt
                    ? backendUser.createdAt.split('T')[0]
                    : new Date().toISOString().split('T')[0],
    backendToken: token,
    fromBackend:  true,
    ...extras,
  };
}

export function AppProvider({ children }) {
  const DATA_VERSION = 'v5';
  const isStale = localStorage.getItem('dh_version') !== DATA_VERSION;
  if (isStale) {
    ['dh_users','dh_houses','dh_orders','dh_messages','dh_user']
      .forEach(k => localStorage.removeItem(k));
    localStorage.setItem('dh_version', DATA_VERSION);
  }

  const [currentUser, setCurrentUser] = useState(() => {
    const s = localStorage.getItem('dh_user');
    return s ? JSON.parse(s) : null;
  });
  const [users,    setUsers]    = useState(() => JSON.parse(localStorage.getItem('dh_users')    || JSON.stringify(INITIAL_USERS)));
  const [houses,   setHouses]   = useState(() => JSON.parse(localStorage.getItem('dh_houses')   || JSON.stringify(INITIAL_HOUSES)));
  const [orders,   setOrders]   = useState(() => JSON.parse(localStorage.getItem('dh_orders')   || JSON.stringify(INITIAL_ORDERS)));
  const [messages, setMessages] = useState(() => JSON.parse(localStorage.getItem('dh_messages') || JSON.stringify(INITIAL_MESSAGES)));
  const [pendingOTPs, setPendingOTPs] = useState({});

  useEffect(() => { localStorage.setItem('dh_users',    JSON.stringify(users));    }, [users]);
  useEffect(() => { localStorage.setItem('dh_houses',   JSON.stringify(houses));   }, [houses]);
  useEffect(() => { localStorage.setItem('dh_orders',   JSON.stringify(orders));   }, [orders]);
  useEffect(() => { localStorage.setItem('dh_messages', JSON.stringify(messages)); }, [messages]);
  useEffect(() => {
    if (currentUser) localStorage.setItem('dh_user', JSON.stringify(currentUser));
    else localStorage.removeItem('dh_user');
  }, [currentUser]);

  const ADMIN_EMAIL    = 'nishimwenyirimanzi5@gmail.com';
  const ADMIN_PASSWORD = '@nishimwe_1';

  // ── LOGIN ─────────────────────────────────────────────────────────────────
  const login = async (email, password) => {
    // Admin hardcoded — always works
    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
      const adminUser = users.find(u => u.role === 'admin') || {
        id: 1, name: 'Nishimwe Nyirimanzi', email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD, phone: '0782556715', role: 'admin',
        avatar: 'NN', avatarColor: '#dc2626', status: 'active', joined: '2024-01-01',
      };
      setCurrentUser(adminUser);
      return { success: true, user: adminUser };
    }

    // Try backend
    try {
      const res = await api.login(email, password);

      // ── 401: wrong password ──────────────────────────────────────────────
      if (res.status === 401 || res.message === 'Invalid credentials') {
        return { error: 'Invalid email or password' };
      }

      // ── Success ──────────────────────────────────────────────────────────
      if (res.success && res.data?.token) {
        const user = buildUser(res.data.user, res.data.token);
        let mergedUser = user;
        setUsers(prev => {
          const existing = prev.find(u => u.email === user.email);
          if (existing) {
            mergedUser = { ...existing, ...user };
            return prev.map(u => u.email === user.email ? mergedUser : u);
          }
          return [...prev, user];
        });
        // Seller plan check
        if (mergedUser.role === 'seller' && !mergedUser.adminGranted) {
          const expiry = mergedUser.planExpiry ? new Date(mergedUser.planExpiry) : null;
          if (!expiry || expiry < new Date()) return { error: 'seller_no_plan' };
        }
        setCurrentUser(mergedUser);
        return { success: true, user: mergedUser };
      }

      // Other backend error
      if (res.message) return { error: res.message };

    } catch (_) {
      // CORS or network error — fall back to localStorage
    }

    // Fallback: localStorage
    const user = users.find(u => u.email === email && u.password === password);
    if (!user) return { error: 'Invalid email or password' };
    if (user.status === 'suspended') return { error: 'Your account has been suspended' };
    if (user.role === 'seller' && !user.adminGranted) {
      const expiry = user.planExpiry ? new Date(user.planExpiry) : null;
      if (!expiry || expiry < new Date()) return { error: 'seller_no_plan' };
    }
    setCurrentUser(user);
    return { success: true, user };
  };

  // ── REGISTER ──────────────────────────────────────────────────────────────
  const register = async (data) => {
    // Check locally first
    if (users.find(u => u.email === data.email)) {
      return { error: 'Email already registered' };
    }

    // Try backend
    try {
      const res = await api.register(
        data.name, data.email, data.password,
        data.role === 'seller' ? 'seller' : 'customer',
        data.location || 'Rwanda'
      );

      // ── 409: email already in backend database ───────────────────────────
      if (res.status === 409 || res.message === 'Email is already in use') {
        return { error: 'This email is already registered. Please sign in instead.' };
      }

      // ── Validation errors (400) ──────────────────────────────────────────
      if (res.status === 400) {
        const msg = res.errors ? res.errors.join(', ') : res.message || 'Invalid data';
        return { error: msg };
      }

      // ── Success (201) ────────────────────────────────────────────────────
      if (res.success && res.data?.token) {
        const user = buildUser(res.data.user, res.data.token, {
          password: data.password,
          role: data.role || 'customer',
        });
        setUsers(prev => [...prev, user]);
        return { success: true, user };
      }

      if (res.message) return { error: res.message };

    } catch (_) {
      // CORS or network error — fall back to localStorage
    }

    // Fallback: localStorage register
    const newUser = {
      ...data,
      id: Date.now(),
      avatar: data.name.slice(0, 2).toUpperCase(),
      avatarColor: data.role === 'seller' ? '#2563eb' : '#16a34a',
      status: 'active',
      joined: new Date().toISOString().split('T')[0],
    };
    setUsers(prev => [...prev, newUser]);
    return { success: true, user: newUser };
  };

  // ── GOOGLE LOGIN ──────────────────────────────────────────────────────────
  const loginWithGoogle = (googleAccount) => {
    let user = users.find(u => u.email === googleAccount.email);
    if (user) {
      if (user.status === 'suspended') return { error: 'Your account has been suspended' };
      if (user.role === 'seller' && !user.adminGranted) {
        const expiry = user.planExpiry ? new Date(user.planExpiry) : null;
        if (!expiry || expiry < new Date()) return { error: 'seller_no_plan' };
      }
      setCurrentUser(user);
      return { success: true, user };
    }
    const newUser = {
      ...googleAccount, id: Date.now(), role: 'customer',
      avatarColor: '#16a34a', status: 'active', password: null, googleAuth: true,
      joined: new Date().toISOString().split('T')[0],
    };
    setUsers(prev => [...prev, newUser]);
    setCurrentUser(newUser);
    return { success: true, user: newUser };
  };

  // ── OTP ───────────────────────────────────────────────────────────────────
  const generateOTP = (email) => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setPendingOTPs(prev => ({ ...prev, [email]: code }));
    return code;
  };
  const verifyOTP = (email, code) => pendingOTPs[email] === code.trim();
  const clearOTP  = (email) => setPendingOTPs(prev => { const n = { ...prev }; delete n[email]; return n; });

  const logout = () => setCurrentUser(null);

  const updateUser = (id, updates) => {
    setUsers(prev => prev.map(u => u.id === id ? { ...u, ...updates } : u));
    if (currentUser?.id === id) setCurrentUser(prev => ({ ...prev, ...updates }));
  };
  const deleteUser = (id) => setUsers(prev => prev.filter(u => u.id !== id));

  const addHouse = (house) => {
    const h = { ...house, id: Date.now(), sellerId: currentUser.id, sellerName: currentUser.name, createdAt: new Date().toISOString().split('T')[0] };
    setHouses(prev => [...prev, h]);
    return h;
  };
  const updateHouse = (id, updates) => setHouses(prev => prev.map(h => h.id === id ? { ...h, ...updates } : h));
  const deleteHouse = (id) => setHouses(prev => prev.filter(h => h.id !== id));

  const addOrder = (order) => {
    const o = { ...order, id: Date.now(), customerId: currentUser.id, customerName: currentUser.name, status: 'pending', createdAt: new Date().toISOString().split('T')[0] };
    setOrders(prev => [...prev, o]);
    return o;
  };
  const updateOrder = (id, updates) => setOrders(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o));

  const sendMessage = (msg) => {
    const m = { ...msg, id: Date.now(), from: currentUser.id, fromName: currentUser.name, createdAt: new Date().toISOString() };
    setMessages(prev => [...prev, m]);
    return m;
  };

  const activatePlan = (userId, plan) => {
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + plan.duration);
    updateUser(userId, { plan: plan.id, planExpiry: expiry.toISOString().split('T')[0] });
  };

  const grantSellerAccess = (userId, durationDays = 30) => {
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + durationDays);
    updateUser(userId, {
      adminGranted: true,
      adminGrantedAt: new Date().toISOString().split('T')[0],
      adminGrantedExpiry: expiry.toISOString().split('T')[0],
      plan: 'admin-granted',
      planExpiry: expiry.toISOString().split('T')[0],
    });
  };

  const revokeSellerAccess = (userId) => {
    updateUser(userId, { adminGranted: false, adminGrantedAt: null, adminGrantedExpiry: null, plan: null, planExpiry: null });
  };

  return (
    <AppContext.Provider value={{
      currentUser, users, houses, orders, messages,
      login, loginWithGoogle, register, logout,
      generateOTP, verifyOTP, clearOTP,
      updateUser, deleteUser,
      addHouse, updateHouse, deleteHouse,
      addOrder, updateOrder, sendMessage,
      activatePlan, grantSellerAccess, revokeSellerAccess,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
