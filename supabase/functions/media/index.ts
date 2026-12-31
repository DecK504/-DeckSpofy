import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k)!;
const store = (n: string) => createClient(env(`MUSIC_${n}_URL`), env(`MUSIC_${n}_SECRET`)).storage;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = req.headers.get('Authorization') ?? '';
    const db = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await db.auth.getUser(auth.replace('Bearer ', ''));
    if (!user) return reply({ error: 'Inicia sesión' }, 401);
    const { data: me } = await db.from('profiles').select('role,is_blocked').eq('id', user.id).single();
    if (!me || me.is_blocked) return reply({ error: 'Cuenta bloqueada' }, 403);
    const b = await req.json();

    if (b.action === 'upload') {
      if (!['A', 'B'].includes(b.node) || !['audio', 'covers', 'avatars', 'albums', 'playlists'].includes(b.bucket)) return reply({ error: 'Destino no válido' }, 400);
      const files = store(b.node).from(b.bucket);
      const { data: mine, error: e1 } = await files.list(user.id, { limit: 100 });
      if (e1) throw e1;
      if (me.role !== 'admin' && mine.length >= 100) return reply({ error: 'Límite de archivos alcanzado' }, 429);
      const ext = String(b.name).split('.').pop()!.replace(/[^a-z0-9]/gi, '').slice(0, 5);
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await files.createSignedUploadUrl(path);
      if (error) throw error;
      return reply({ path, token: data.token });
    }

    const node = ['A', 'B'].find((n) => String(b.url).startsWith(env(`MUSIC_${n}_URL`) + '/storage/v1/object/public/audio/'));
    if (!node) return reply({ error: 'Archivo no válido' }, 400);
    const path = decodeURIComponent(String(b.url).split('/public/audio/')[1]);
    const files = store(node).from('audio');

    if (b.action === 'exists') {
      if (!path.startsWith(user.id + '/') && me.role !== 'admin') return reply({ ok: false });
      const [folder, name] = path.split('/');
      const { data } = await files.list(folder, { search: name });
      return reply({ ok: !!data?.length });
    }

    // Las consultas usan la sesión del usuario: RLS decide qué puede ver
    let allowed = me.role === 'admin';
    if (!allowed) {
      const { data } = await db.from('songs').select('id').eq('audio_url', b.url).eq('status', 'approved').limit(1);
      allowed = !!data?.length;
    }
    if (!allowed && path.startsWith(user.id + '/')) {
      const { data } = await db.from('song_submissions').select('id').eq('audio_url', b.url).eq('submitted_by', user.id).limit(1);
      allowed = !!data?.length;
    }
    if (!allowed) return reply({ error: 'No autorizado' }, 403);
    const { data, error } = await files.createSignedUrl(path, 3600);
    if (error) throw error;
    return reply({ signed: data.signedUrl });
  } catch (e) {
    console.error(e);
    return reply({ error: 'Error del servidor' }, 500);
  }
});
