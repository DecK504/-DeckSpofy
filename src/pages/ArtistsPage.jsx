import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic2,
  Upload,
  CheckCircle2,
  Clock,
  XCircle,
  Edit3,
  AlertTriangle,
  HardDrive,
} from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { smartUploadMedia, readAudioDuration } from '../lib/smartStorage';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';
import logoSrc from '../assets/logo.png';

export function ArtistsPage() {
  const { user, profile, artistProfile, setArtistProfile, refreshProfile } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [genresList, setGenresList] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  // Artist Profile Form
  const [artistName, setArtistName] = useState('');
  const [artistBio, setArtistBio] = useState('');
  const [artistGenres, setArtistGenres] = useState('');
  const [artistPhotoFile, setArtistPhotoFile] = useState(null);
  const [savingArtist, setSavingArtist] = useState(false);

  // Song Submission Form
  const [editingSubmission, setEditingSubmission] = useState(null);
  const [songTitle, setSongTitle] = useState('');
  const [albumName, setAlbumName] = useState('');
  const [songGenre, setSongGenre] = useState('Pop');
  const [audioFile, setAudioFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [plainLyrics, setPlainLyrics] = useState('');
  const [syncedLrc, setSyncedLrc] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [uploadStage, setUploadStage] = useState('');
  const [submittingSong, setSubmittingSong] = useState(false);

  useEffect(() => {
    supabaseMain
      .from('genres')
      .select('name')
      .order('name')
      .then(({ data }) => {
        if (data?.length) {
          setGenresList(data.map((g) => g.name));
          setSongGenre(data[0].name);
        }
      });
  }, []);

  useEffect(() => {
    if (artistProfile) {
      setArtistName(artistProfile.name || '');
      setArtistBio(artistProfile.bio || '');
      setArtistGenres((artistProfile.genres || []).join(', '));
    } else if (profile) {
      setArtistName(profile.name || '');
    }
  }, [artistProfile, profile]);

  const loadMySubmissions = async () => {
    if (!user) return;
    const { data } = await supabaseMain
      .from('song_submissions')
      .select('*')
      .eq('submitted_by', user.id)
      .order('created_at', { ascending: false });
    setSubmissions(data || []);
  };

  useEffect(() => {
    loadMySubmissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  if (!user) {
    return (
      <div className="empty-state">
        <Mic2 size={36} color="var(--ds-sky-blue)" />
        <h2>{t('artists.title')}</h2>
        <p>{t('common.loginRequired')}</p>
        <Link to="/login" className="btn btn-primary">
          {t('nav.login')}
        </Link>
      </div>
    );
  }

  const handleSaveArtist = async (e) => {
    e.preventDefault();
    if (!artistName.trim()) return;
    setSavingArtist(true);
    try {
      let avatarUrl = artistProfile?.avatar_url || null;
      let avatarNode = artistProfile?.avatar_storage_node || null;
      let avatarPath = artistProfile?.avatar_storage_path || null;

      if (artistPhotoFile) {
        const up = await smartUploadMedia({
          file: artistPhotoFile,
          fileType: 'avatar',
          userId: user.id,
        });
        avatarUrl = up.publicUrl;
        avatarNode = up.storageNode;
        avatarPath = up.path;
      }

      const genresArr = artistGenres
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean);

      if (artistProfile) {
        const { data, error } = await supabaseMain
          .from('artists')
          .update({
            name: artistName.trim(),
            bio: artistBio.trim(),
            genres: genresArr,
            avatar_url: avatarUrl,
            avatar_storage_node: avatarNode,
            avatar_storage_path: avatarPath,
          })
          .eq('id', artistProfile.id)
          .select()
          .single();
        if (error) throw error;
        setArtistProfile(data);
      } else {
        const slugBase = artistName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'artist';
        const slug = `${slugBase}-${user.id.slice(0, 6)}`;
        const { data, error } = await supabaseMain
          .from('artists')
          .insert({
            user_id: user.id,
            name: artistName.trim(),
            slug,
            bio: artistBio.trim(),
            genres: genresArr,
            avatar_url: avatarUrl,
            avatar_storage_node: avatarNode,
            avatar_storage_path: avatarPath,
          })
          .select()
          .single();
        if (error) throw error;
        setArtistProfile(data);
      }

      setArtistPhotoFile(null);
      await refreshProfile();
      showToast(t('common.successSaved'), 'success');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSavingArtist(false);
    }
  };

  const startEditRejected = (sub) => {
    setEditingSubmission(sub);
    setSongTitle(sub.title);
    setAlbumName(sub.album_name || '');
    setSongGenre(sub.genre || 'Pop');
    setPlainLyrics(sub.plain_lyrics || '');
    setSyncedLrc(sub.synced_lrc || '');
    setRightsConfirmed(true);
    setAudioFile(null);
    setCoverFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditSubmission = () => {
    setEditingSubmission(null);
    setSongTitle('');
    setAlbumName('');
    setPlainLyrics('');
    setSyncedLrc('');
    setAudioFile(null);
    setCoverFile(null);
    setRightsConfirmed(false);
  };

  const stageLabel = (stage) => {
    if (stage === 'hashing') return t('artists.uploadStageHashing');
    if (stage === 'checking_nodes') return t('artists.uploadStageChecking');
    if (stage === 'uploading_A') return t('artists.uploadStageUploadingA');
    if (stage === 'uploading_B') return t('artists.uploadStageUploadingB');
    if (stage?.startsWith('verifying')) return t('artists.uploadStageVerifying');
    return '';
  };

  const handleSubmitSong = async (e) => {
    e.preventDefault();
    if (!artistProfile) {
      showToast(t('artists.createProfileTitle'), 'error');
      return;
    }
    if (!rightsConfirmed) {
      showToast(t('artists.rightsCheck'), 'error');
      return;
    }
    if (!editingSubmission && !audioFile) {
      showToast(t('artists.audioFile'), 'error');
      return;
    }

    setSubmittingSong(true);
    try {
      let audioRes = null;
      let durationSeconds = editingSubmission?.duration_seconds || 0;

      if (audioFile) {
        durationSeconds = await readAudioDuration(audioFile);
        audioRes = await smartUploadMedia({
          file: audioFile,
          fileType: 'audio',
          userId: user.id,
          onStatus: setUploadStage,
        });
      }

      let coverRes = null;
      if (coverFile) {
        coverRes = await smartUploadMedia({
          file: coverFile,
          fileType: 'cover',
          userId: user.id,
          onStatus: setUploadStage,
        });
      }

      if (editingSubmission) {
        const payload = {
          title: songTitle.trim(),
          album_name: albumName.trim(),
          genre: songGenre,
          plain_lyrics: plainLyrics,
          synced_lrc: syncedLrc,
          rights_confirmed: rightsConfirmed,
          duration_seconds: durationSeconds,
        };
        if (audioRes) {
          payload.audio_url = audioRes.publicUrl;
          payload.audio_storage_node = audioRes.storageNode;
          payload.audio_storage_bucket = audioRes.bucket;
          payload.audio_storage_path = audioRes.path;
          payload.file_size_bytes = audioRes.fileSizeBytes;
          payload.file_hash = audioRes.sha256Hash;
        }
        if (coverRes) {
          payload.cover_url = coverRes.publicUrl;
          payload.cover_storage_node = coverRes.storageNode;
          payload.cover_storage_path = coverRes.path;
        }
        const { error } = await supabaseMain
          .from('song_submissions')
          .update(payload)
          .eq('id', editingSubmission.id);
        if (error) throw error;
      } else {
        const { error } = await supabaseMain.from('song_submissions').insert({
          artist_id: artistProfile.id,
          submitted_by: user.id,
          title: songTitle.trim(),
          album_name: albumName.trim(),
          genre: songGenre,
          duration_seconds: durationSeconds,
          audio_url: audioRes.publicUrl,
          cover_url: coverRes?.publicUrl || artistProfile.avatar_url || null,
          audio_storage_node: audioRes.storageNode,
          audio_storage_bucket: audioRes.bucket,
          audio_storage_path: audioRes.path,
          cover_storage_node: coverRes?.storageNode || null,
          cover_storage_path: coverRes?.path || null,
          file_size_bytes: audioRes.fileSizeBytes,
          file_hash: audioRes.sha256Hash,
          plain_lyrics: plainLyrics,
          synced_lrc: syncedLrc,
          rights_confirmed: true,
        });
        if (error) throw error;
      }

      showToast(t('common.successSaved'), 'success');
      cancelEditSubmission();
      await loadMySubmissions();
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSubmittingSong(false);
      setUploadStage('');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Mic2 size={26} color="var(--ds-sky-blue)" />
            {t('artists.title')}
          </h1>
          <p className="page-subtitle">{t('artists.subtitle')}</p>
        </div>
      </div>

      <div className="glass-subtle" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
        <AlertTriangle size={18} color="var(--ds-warning)" style={{ flexShrink: 0 }} />
        <span style={{ fontSize: '0.88rem', color: 'var(--ds-text-secondary)' }}>
          {t('artists.approvalNotice')}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 22,
          alignItems: 'start',
        }}
      >
        {/* Artist Profile Card */}
        <section className="glass-panel" style={{ padding: 22 }}>
          <h2 style={{ fontSize: '1.18rem', marginBottom: 14 }}>
            {artistProfile ? t('artists.editProfileTitle') : t('artists.createProfileTitle')}
          </h2>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
            <img
              src={artistProfile?.avatar_url || logoSrc}
              alt={artistName || 'Artist'}
              style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--ds-border-strong)' }}
            />
            <div>
              <strong>{artistProfile?.name || profile?.name}</strong>
              <p className="page-subtitle" style={{ fontSize: '0.8rem' }}>
                @{profile?.username}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveArtist} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div className="form-group">
              <label className="form-label">{t('artists.artistName')}</label>
              <input
                type="text"
                required
                className="form-input"
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">{t('artists.artistBio')}</label>
              <textarea
                className="form-textarea"
                value={artistBio}
                onChange={(e) => setArtistBio(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">{t('artists.artistGenres')}</label>
              <input
                type="text"
                className="form-input"
                placeholder="Pop, Urbana, Electrónica"
                value={artistGenres}
                onChange={(e) => setArtistGenres(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">{t('artists.artistPhoto')}</label>
              <input
                type="file"
                accept="image/*"
                className="form-input"
                onChange={(e) => setArtistPhotoFile(e.target.files?.[0] || null)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingArtist}>
              {savingArtist ? t('common.loading') : t('artists.saveArtistBtn')}
            </button>
          </form>
        </section>

        {/* Song Upload / Resubmit Form */}
        <section className="glass-panel" style={{ padding: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ fontSize: '1.18rem' }}>
              {editingSubmission ? t('artists.editSubmissionTitle') : t('artists.uploadSongTitle')}
            </h2>
            {editingSubmission && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={cancelEditSubmission}>
                {t('common.cancel')}
              </button>
            )}
          </div>

          <form onSubmit={handleSubmitSong} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div className="form-group">
              <label className="form-label">{t('artists.songTitle')}</label>
              <input
                type="text"
                required
                className="form-input"
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="form-group">
                <label className="form-label">{t('artists.albumName')}</label>
                <input
                  type="text"
                  className="form-input"
                  value={albumName}
                  onChange={(e) => setAlbumName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('artists.genre')}</label>
                <select
                  className="form-select"
                  value={songGenre}
                  onChange={(e) => setSongGenre(e.target.value)}
                >
                  {(genresList.length ? genresList : ['Pop', 'Urbano / Reggaetón', 'Electrónica', 'Rock']).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                {t('artists.audioFile')} {editingSubmission ? '(Opcional si mantienes el actual)' : ''}
              </label>
              <input
                type="file"
                accept="audio/*"
                required={!editingSubmission}
                className="form-input"
                onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">{t('artists.coverFile')}</label>
              <input
                type="file"
                accept="image/*"
                className="form-input"
                onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">{t('artists.plainLyrics')}</label>
              <textarea
                className="form-textarea"
                value={plainLyrics}
                onChange={(e) => setPlainLyrics(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">{t('artists.syncedLyrics')}</label>
              <textarea
                className="form-textarea"
                style={{ fontFamily: 'var(--ds-font-mono)', fontSize: '0.82rem' }}
                placeholder="[00:12.40] Primera línea de la canción..."
                value={syncedLrc}
                onChange={(e) => setSyncedLrc(e.target.value)}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: '0.84rem', color: 'var(--ds-text-secondary)' }}>
              <input
                type="checkbox"
                checked={rightsConfirmed}
                onChange={(e) => setRightsConfirmed(e.target.checked)}
                style={{ marginTop: 3 }}
              />
              <span>{t('artists.rightsCheck')}</span>
            </label>

            {uploadStage && (
              <div className="glass-subtle" style={{ padding: 10, fontSize: '0.84rem', color: 'var(--ds-sky-blue)' }}>
                {stageLabel(uploadStage)}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submittingSong || !artistProfile}
            >
              <Upload size={16} />
              {submittingSong
                ? t('common.loading')
                : editingSubmission
                  ? t('artists.resubmitBtn')
                  : t('artists.submitBtn')}
            </button>
          </form>
        </section>
      </div>

      {/* Submissions Status Tracker */}
      <section className="glass-panel" style={{ padding: 22 }}>
        <h2 style={{ fontSize: '1.18rem', marginBottom: 14 }}>{t('artists.mySubmissions')}</h2>
        {submissions.length === 0 ? (
          <div className="empty-state">
            <p>{t('artists.noSubmissions')}</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="glass-subtle"
                style={{
                  padding: 14,
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <img
                    src={sub.cover_url || logoSrc}
                    alt={sub.title}
                    style={{ width: 52, height: 52, borderRadius: 10, objectFit: 'cover' }}
                  />
                  <div>
                    <strong>{sub.title}</strong>
                    <div className="media-meta">
                      {sub.genre} {sub.album_name ? `· ${sub.album_name}` : ''} ·{' '}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <HardDrive size={12} /> {t('player.storageNodeBadge')} {sub.audio_storage_node}
                      </span>
                    </div>
                    {sub.status === 'rejected' && sub.rejection_reason && (
                      <div style={{ marginTop: 6, fontSize: '0.82rem', color: '#FCA5A5' }}>
                        <strong>{t('artists.rejectionReason')}:</strong> {sub.rejection_reason}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {sub.status === 'pending' && (
                    <span className="badge badge-pending">
                      <Clock size={13} /> {t('artists.statusPending')}
                    </span>
                  )}
                  {sub.status === 'approved' && (
                    <span className="badge badge-approved">
                      <CheckCircle2 size={13} /> {t('artists.statusApproved')}
                    </span>
                  )}
                  {sub.status === 'rejected' && (
                    <>
                      <span className="badge badge-rejected">
                        <XCircle size={13} /> {t('artists.statusRejected')}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startEditRejected(sub)}
                      >
                        <Edit3 size={14} /> {t('artists.editAndResubmit')}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
