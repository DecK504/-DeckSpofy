import { media } from './secureAudio';
import {
  supabaseMain,
  getStorageClientByNode,
  getStorageConfigByNode,
  checkAllSupabaseNodes,
} from './supabaseClients';


const ALLOWED_RULES = {
  audio: {
    bucket: 'audio',
    maxBytes: 50 * 1024 * 1024, // 50 MB
    mimePrefixes: ['audio/'],
  },
  cover: {
    bucket: 'covers',
    maxBytes: 10 * 1024 * 1024, // 10 MB
    mimePrefixes: ['image/'],
  },
  avatar: {
    bucket: 'avatars',
    maxBytes: 5 * 1024 * 1024, // 5 MB
    mimePrefixes: ['image/'],
  },
  album: {
    bucket: 'albums',
    maxBytes: 10 * 1024 * 1024,
    mimePrefixes: ['image/'],
  },
  playlist: {
    bucket: 'playlists',
    maxBytes: 10 * 1024 * 1024,
    mimePrefixes: ['image/'],
  },
};

const IDB_NAME = 'deckspofy_retry_queue';
const IDB_STORE = 'pending_uploads';

function openRetryDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function queueFailedUploadLocally(entry) {
  try {
    const db = await openRetryDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful fallback if IndexedDB restricted
  }
}

export async function getPendingLocalRetries() {
  try {
    const db = await openRetryDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function removeLocalRetry(id) {
  try {
    const db = await openRetryDb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export function validateMediaFile(file, fileType) {
  const rule = ALLOWED_RULES[fileType];
  if (!rule) {
    throw new Error(`Unsupported file type category: ${fileType}`);
  }
  if (!file) {
    throw new Error('No file selected');
  }
  if (file.size <= 0) {
    throw new Error('Empty file is not allowed');
  }
  if (file.size > rule.maxBytes) {
    const maxMb = Math.round(rule.maxBytes / (1024 * 1024));
    throw new Error(`File exceeds maximum allowed size (${maxMb} MB)`);
  }
  const mime = (file.type || '').toLowerCase();
  const validMime = rule.mimePrefixes.some((prefix) => mime.startsWith(prefix));
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const fallbackAudioExts = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm'];
  const fallbackImageExts = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const validExt =
    fileType === 'audio' ? fallbackAudioExts.includes(ext) : fallbackImageExts.includes(ext);

  if (!validMime && !validExt) {
    throw new Error(`Invalid format (${file.type || ext}) for ${fileType}`);
  }
  return rule;
}

export async function computeFileSha256(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function readAudioDuration(file) {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => {
        const secs = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
        URL.revokeObjectURL(url);
        resolve(secs);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      audio.src = url;
    } catch {
      resolve(0);
    }
  });
}

async function verifyRemoteObjectExists(publicUrl) {
  try {
    if (publicUrl.includes('/public/audio/')) return (await media({ action: 'exists', url: publicUrl })).ok;
    return (await fetch(publicUrl, { method: 'HEAD' })).ok;
  } catch {
    return false;
  }
}

async function uploadToNode(node, bucket, objectPath, file) {
  const client = getStorageClientByNode(node);
  const d = await media({ action: 'upload', node, bucket, name: objectPath });
  const { error } = await client.storage.from(bucket).uploadToSignedUrl(d.path, d.token, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return { path: d.path, publicUrl: client.storage.from(bucket).getPublicUrl(d.path).data.publicUrl };
}

/**
 * Smart multi-Supabase upload engine:
 * 1. Validates file & computes SHA-256
 * 2. Deduplicates against existing verified storage_files
 * 3. Checks Node A & Node B health & available space
 * 4. Uploads to Node A; fails over automatically to Node B if A fails/full
 * 5. Verifies object via HEAD request & records metadata in Supabase Principal
 */
export async function smartUploadMedia({ file, fileType, userId, onStatus }) {
  const rule = validateMediaFile(file, fileType);
  onStatus?.('hashing');

  const sha256Hash = await computeFileSha256(file);

  // Check duplicate in Principal ledger
  const { data: existingDup } = await supabaseMain
    .from('storage_files')
    .select('*')
    .eq('sha256_hash', sha256Hash)
    .eq('file_type', fileType)
    .eq('status', 'verified')
    .limit(1)
    .maybeSingle();

  if (existingDup && existingDup.public_url) {
    const stillAlive = await verifyRemoteObjectExists(existingDup.public_url);
    if (stillAlive) {
      onStatus?.('deduplicated');
      return {
        storageNode: existingDup.storage_node,
        bucket: existingDup.bucket_name,
        path: existingDup.object_path,
        publicUrl: existingDup.public_url,
        fileSizeBytes: existingDup.file_size_bytes || file.size,
        sha256Hash,
        deduplicated: true,
      };
    }
  }

  // Check connection & capacity on A and B
  onStatus?.('checking_nodes');
  const [health, nodesCfgRes, sessionRes] = await Promise.all([
    checkAllSupabaseNodes(),
    supabaseMain.from('storage_nodes_config').select('*'),
    supabaseMain.auth.getSession(),
  ]);

  const accessToken = sessionRes?.data?.session?.access_token || '';
  const cfgMap = {};
  (nodesCfgRes.data || []).forEach((row) => {
    cfgMap[row.node] = row;
  });

  const isNodeAvailable = (nodeHealth, nodeCfg) => {
    if (nodeCfg && nodeCfg.is_enabled === false) return false;
    if (!nodeHealth.online) return false;
    if (
      nodeHealth.totalBytes !== null &&
      nodeHealth.quotaBytes &&
      nodeHealth.totalBytes + file.size > nodeHealth.quotaBytes * 0.96
    ) {
      return false;
    }
    return true;
  };

  const candidates = [];
  if (isNodeAvailable(health.nodeA, cfgMap.A)) candidates.push('A');
  if (isNodeAvailable(health.nodeB, cfgMap.B)) candidates.push('B');
  if (!candidates.includes('A')) candidates.push('A');
  if (!candidates.includes('B')) candidates.push('B');

  const safeExt = (file.name.split('.').pop() || 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8) || 'bin';
  const uniqueName = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${safeExt}`;
  const objectPath = `${userId}/${uniqueName}`;

  const errors = [];

  for (const node of candidates) {
    try {
      onStatus?.(`uploading_${node}`);
      const uploaded = await uploadToNode(node, rule.bucket, objectPath, file, accessToken);

      onStatus?.(`verifying_${node}`);
      const verified = await verifyRemoteObjectExists(uploaded.publicUrl);
      if (!verified) {
        throw new Error(`Upload verification failed on Node ${node}`);
      }

      await supabaseMain.from('storage_files').insert({
        storage_node: node,
        bucket_name: rule.bucket,
        object_path: uploaded.path,
        public_url: uploaded.publicUrl,
        file_type: fileType,
        mime_type: file.type || 'application/octet-stream',
        file_size_bytes: file.size,
        sha256_hash: sha256Hash,
        uploaded_by: userId,
        status: 'verified',
        metadata: { originalName: file.name },
      });

      return {
        storageNode: node,
        bucket: rule.bucket,
        path: uploaded.path,
        publicUrl: uploaded.publicUrl,
        fileSizeBytes: file.size,
        sha256Hash,
        deduplicated: false,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Upload error on Node ${node}`;
      errors.push(`Node ${node}: ${msg}`);

      await supabaseMain.from('storage_files').insert({
        storage_node: node,
        bucket_name: rule.bucket,
        object_path: objectPath,
        public_url: null,
        file_type: fileType,
        mime_type: file.type || 'application/octet-stream',
        file_size_bytes: file.size,
        sha256_hash: sha256Hash,
        uploaded_by: userId,
        status: 'failed',
        error_message: msg,
        metadata: { originalName: file.name },
      });
    }
  }

  // Queue in IndexedDB so Admin "Reintentar operaciones fallidas" can recover it
  await queueFailedUploadLocally({
    id: crypto.randomUUID(),
    fileName: file.name,
    fileType,
    mimeType: file.type,
    fileBlob: file,
    userId,
    sha256Hash,
    error: errors.join(' | '),
    createdAt: new Date().toISOString(),
  });

  throw new Error(errors.join(' | '));
}

/**
 * Retries both locally queued failed uploads (IndexedDB) and failed storage_files verification records.
 */
export async function retryFailedStorageOperations(currentUserId) {
  let recovered = 0;
  let stillFailed = 0;

  // 1. Retry locally cached blobs
  const localQueue = await getPendingLocalRetries();
  for (const item of localQueue) {
    try {
      const fileObj = new File([item.fileBlob], item.fileName, { type: item.mimeType });
      await smartUploadMedia({
        file: fileObj,
        fileType: item.fileType,
        userId: item.userId || currentUserId,
      });
      await removeLocalRetry(item.id);
      recovered += 1;
    } catch {
      stillFailed += 1;
    }
  }

  // 2. Re-verify failed rows in storage_files that actually have a public_url
  const { data: failedRows } = await supabaseMain
    .from('storage_files')
    .select('*')
    .eq('status', 'failed')
    .limit(25);

  for (const row of failedRows || []) {
    if (row.public_url) {
      const ok = await verifyRemoteObjectExists(row.public_url);
      if (ok) {
        await supabaseMain
          .from('storage_files')
          .update({
            status: 'verified',
            error_message: null,
            retry_count: (row.retry_count || 0) + 1,
          })
          .eq('id', row.id);
        recovered += 1;
        continue;
      }
    }
    await supabaseMain
      .from('storage_files')
      .update({ retry_count: (row.retry_count || 0) + 1 })
      .eq('id', row.id);
    stillFailed += 1;
  }

  return { recovered, stillFailed };
}

export function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(num) / Math.log(1024));
  return `${(num / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}
