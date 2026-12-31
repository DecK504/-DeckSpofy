import { createClient } from '@supabase/supabase-js';

/**
 * Normalize Supabase URL in case a user pastes https://xxx.supabase.co/rest/v1/
 */
export function normalizeSupabaseUrl(rawUrl) {
  if (!rawUrl) return '';
  return rawUrl
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export const SUPABASE_CONFIG = {
  main: {
    url: normalizeSupabaseUrl(
      import.meta.env.VITE_SUPABASE_MAIN_URL || 'https://rttndonwlasfsjpaytcd.supabase.co'
    ),
    key:
      import.meta.env.VITE_SUPABASE_MAIN_KEY ||
      'sb_publishable_PVzLD3ac_RkhPmU7XUUN5w_CTugDju6',
    label: 'Supabase Principal',
  },
  musicA: {
    url: normalizeSupabaseUrl(
      import.meta.env.VITE_SUPABASE_MUSIC_A_URL || 'https://nltmyoilugjjlzmvkjlw.supabase.co'
    ),
    key:
      import.meta.env.VITE_SUPABASE_MUSIC_A_KEY ||
      'sb_publishable_5BNeur_ojPcLUHKaDP9Esw_rh9cb6Ok',
    label: 'Supabase Música A',
  },
  musicB: {
    url: normalizeSupabaseUrl(
      import.meta.env.VITE_SUPABASE_MUSIC_B_URL || 'https://qanhrdoojkguxbbsefre.supabase.co'
    ),
    key:
      import.meta.env.VITE_SUPABASE_MUSIC_B_KEY ||
      'sb_publishable_XTmTYBbWdUpkK2QEvEXoXw_tzkJiFSm',
    label: 'Supabase Música B',
  },
};

export const supabaseMain = createClient(SUPABASE_CONFIG.main.url, SUPABASE_CONFIG.main.key, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    storageKey: 'deckspofy-main-auth',
  },
});

export const supabaseMusicA = createClient(SUPABASE_CONFIG.musicA.url, SUPABASE_CONFIG.musicA.key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

export const supabaseMusicB = createClient(SUPABASE_CONFIG.musicB.url, SUPABASE_CONFIG.musicB.key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

export function getStorageClientByNode(node) {
  return node === 'B' ? supabaseMusicB : supabaseMusicA;
}

export function getStorageConfigByNode(node) {
  return node === 'B' ? SUPABASE_CONFIG.musicB : SUPABASE_CONFIG.musicA;
}

/**
 * Dynamically inspects enabled auth providers on Supabase Principal
 * so Google / Facebook buttons appear only if configured.
 */
export async function fetchEnabledAuthProviders() {
  try {
    const res = await fetch(`${SUPABASE_CONFIG.main.url}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_CONFIG.main.key },
    });
    if (!res.ok) {
      return { email: true, google: false, facebook: false };
    }
    const data = await res.json();
    return {
      email: Boolean(data?.external?.email ?? true),
      google: Boolean(data?.external?.google),
      facebook: Boolean(data?.external?.facebook),
      mailerAutoconfirm: Boolean(data?.mailer_autoconfirm),
    };
  } catch {
    return { email: true, google: false, facebook: false };
  }
}

/**
 * Ping health and storage stats across Principal, Node A, and Node B.
 */
export async function checkAllSupabaseNodes() {
  const checkMain = async () => {
    const t0 = performance.now();
    try {
      const [authRes, dbRes] = await Promise.all([
        fetch(`${SUPABASE_CONFIG.main.url}/auth/v1/settings`, {
          headers: { apikey: SUPABASE_CONFIG.main.key },
        }),
        supabaseMain.from('genres').select('id', { count: 'exact', head: true }),
      ]);
      const latencyMs = Math.round(performance.now() - t0);
      if (!authRes.ok) {
        return {
          key: 'main',
          label: SUPABASE_CONFIG.main.label,
          url: SUPABASE_CONFIG.main.url,
          online: false,
          schemaReady: false,
          latencyMs,
          error: `HTTP ${authRes.status}`,
        };
      }
      return {
        key: 'main',
        label: SUPABASE_CONFIG.main.label,
        url: SUPABASE_CONFIG.main.url,
        online: true,
        schemaReady: !dbRes.error,
        latencyMs,
        error: dbRes.error ? dbRes.error.message : null,
      };
    } catch (err) {
      return {
        key: 'main',
        label: SUPABASE_CONFIG.main.label,
        url: SUPABASE_CONFIG.main.url,
        online: false,
        schemaReady: false,
        latencyMs: Math.round(performance.now() - t0),
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  };

  const checkStorageNode = async (nodeKey, client, cfg) => {
    const t0 = performance.now();
    try {
      const [rpcRes, bucketRes] = await Promise.all([
        client.rpc('get_storage_stats'),
        client.storage.listBuckets(),
      ]);
      const latencyMs = Math.round(performance.now() - t0);

      const hasBuckets = Array.isArray(bucketRes.data) && bucketRes.data.length > 0;
      const statsData = rpcRes.data && !rpcRes.error ? rpcRes.data : null;

      // Also probe audio bucket directly in case listBuckets is restricted for anon
      let audioBucketReachable = hasBuckets;
      if (!audioBucketReachable) {
        const listAudio = await client.storage.from('audio').list('', { limit: 1 });
        audioBucketReachable = !listAudio.error;
      }

      const isOnline = !bucketRes.error || Boolean(statsData) || audioBucketReachable;
      return {
        key: nodeKey,
        label: cfg.label,
        url: cfg.url,
        online: isOnline,
        bucketsReady: hasBuckets || audioBucketReachable,
        rpcReady: Boolean(statsData),
        latencyMs,
        totalFiles: statsData?.total_files ?? null,
        totalBytes: statsData?.total_bytes ?? null,
        quotaBytes: statsData?.quota_bytes ?? 1073741824,
        buckets: statsData?.buckets ?? {},
        error: !isOnline
          ? bucketRes.error?.message || rpcRes.error?.message || 'Node unreachable'
          : rpcRes.error && !hasBuckets
            ? rpcRes.error.message
            : null,
      };
    } catch (err) {
      return {
        key: nodeKey,
        label: cfg.label,
        url: cfg.url,
        online: false,
        bucketsReady: false,
        rpcReady: false,
        latencyMs: Math.round(performance.now() - t0),
        totalFiles: null,
        totalBytes: null,
        quotaBytes: 1073741824,
        buckets: {},
        error: err instanceof Error ? err.message : 'Network error',
      };
    }
  };

  const [main, nodeA, nodeB] = await Promise.all([
    checkMain(),
    checkStorageNode('A', supabaseMusicA, SUPABASE_CONFIG.musicA),
    checkStorageNode('B', supabaseMusicB, SUPABASE_CONFIG.musicB),
  ]);

  return { main, nodeA, nodeB, checkedAt: new Date().toISOString() };
}
