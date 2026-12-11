// Estado de sesión compartido por las vistas.
import { api, setCsrf } from './api.js';

export const state = { me: { user: null }, catalog: null };

export async function refreshMe() {
  try {
    state.me = await api.get('/api/auth/me');
  } catch {
    state.me = { user: null };
  }
  setCsrf(state.me.csrf || null);
  return state.me;
}

export async function getCatalog() {
  if (!state.catalog) state.catalog = await api.get('/api/catalog');
  return state.catalog;
}

export const hasRole = (r) => !!state.me.user?.roles.includes(r);
export const go = (hash) => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };

/** Redirige al login conservando el destino. */
export function requireLogin() {
  if (state.me.user) return true;
  sessionStorage.setItem('afterLogin', location.hash);
  go('#/entrar');
  return false;
}
