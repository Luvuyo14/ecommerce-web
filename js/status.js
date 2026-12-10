import { api } from './api.js';

// Fills the little "API: online / offline" badge in the page header.
export async function showApiStatus() {
  const badge = document.getElementById('api-status');
  if (!badge) return;

  try {
    await api('/health');
    badge.textContent = 'API: online';
    badge.className = 'badge badge-ok';
  } catch {
    badge.textContent = 'API: offline';
    badge.className = 'badge badge-bad';
  }
}