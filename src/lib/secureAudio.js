import { supabaseMain } from './supabaseClients';

export async function media(body) {
  const { data, error } = await supabaseMain.functions.invoke('media', { body });
  if (error) throw error;
  return data;
}

const cache = new Map();
export async function signAudio(url) {
  const hit = cache.get(url);
  if (hit && Date.now() < hit.until) return hit.signed;
  const { signed } = await media({ action: 'play', url });
  cache.set(url, { signed, until: Date.now() + 50 * 60 * 1000 });
  return signed;
}
