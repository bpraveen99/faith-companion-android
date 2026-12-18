import React, { useState, useMemo } from 'react';
import {
  Play,
  Shuffle,
  Search as SearchIcon,
  Heart,
  Download,
  Check,
  Plus,
  ChevronLeft,
  Disc3,
  Music2,
  ListMusic,
  Sparkles,
  FileSpreadsheet,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useAudioPlayer } from './store/AudioPlayerContext';
import {
  buildAudioHomeViewModel,
  formatDuration,
  formatTrackSubtitle,
  exportAudioPlaylistToPptx,
} from './audioService';

/**
 * Full Spotify-Grade Audio Experience (Home, Search, Album Detail, Artist Detail, Playlist Detail + .pptx export).
 * Automatically adapts to missing Artist/Genre ID3 tags and highlights standalone tracks in "Other Songs You May Like".
 */
const AudioPlayerRoot = () => {
  const {
    catalog,
    catalogLoading,
    tracksById,
    albumsById,
    artistsById,
    currentTrack,
    likedIds,
    followedArtistIds,
    offlineIndex,
    downloadProgress,
    userPlaylists,
    history,
    playTrack,
    playTrackList,
    queueNext,
    toggleLike,
    toggleFollowArtist,
    downloadTrack,
    removeOffline,
    createUserPlaylist,
  } = useAudioPlayer();

  const [subScreen, setSubScreen] = useState('home'); // 'home' | 'search' | 'album' | 'artist' | 'playlist'
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedId, setSelectedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreatingPl, setIsCreatingPl] = useState(false);
  const [newPlTitle, setNewPlTitle] = useState('');
  const [exportStatus, setExportStatus] = useState(null);

  const vm = useMemo(
    () =>
      buildAudioHomeViewModel({
        catalog,
        likedIds,
        offlineIndex,
        history,
        userPlaylists,
        activeFilter,
      }),
    [catalog, likedIds, offlineIndex, history, userPlaylists, activeFilter]
  );

  const likedTracks = useMemo(
    () => likedIds.map((id) => tracksById[id]).filter(Boolean),
    [likedIds, tracksById]
  );

  const downloadedTracks = useMemo(
    () => Object.keys(offlineIndex).map((id) => tracksById[id]).filter(Boolean),
    [offlineIndex, tracksById]
  );

  const handleOpenAlbum = (albumId) => {
    setSelectedId(albumId);
    setSubScreen('album');
  };

  const handleOpenArtist = (artistId) => {
    setSelectedId(artistId);
    setSubScreen('artist');
  };

  const handleOpenPlaylist = (playlistId) => {
    setSelectedId(playlistId);
    setSubScreen('playlist');
  };

  /* -------------------- SUB-SCREEN: AUDIO SEARCH -------------------- */
  if (subScreen === 'search') {
    const q = searchQuery.trim().toLowerCase();
    const matchedTracks = (catalog.tracks || []).filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.albumTitle || '').toLowerCase().includes(q) ||
        (t.artistNames || []).some((a) => a.toLowerCase().includes(q)) ||
        (t.bibleRefs || []).some((r) => r.toLowerCase().includes(q))
    );
    const matchedAlbums = (catalog.albums || []).filter(
      (a) => !q || a.title.toLowerCase().includes(q)
    );

    return (
      <div className="space-y-4 animate-fade-in">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubScreen('home')}
            className="w-9 h-9 rounded-full fc-card flex items-center justify-center text-text-main shrink-0"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex-1 fc-card rounded-full px-3.5 py-2 flex items-center gap-2">
            <SearchIcon size={15} className="text-text-muted shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search worship songs, albums, verses..."
              className="flex-1 bg-transparent text-xs text-text-main placeholder:text-text-muted focus:outline-none"
              autoFocus
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} className="text-text-muted">
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {matchedAlbums.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Albums
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {matchedAlbums.map((alb) => (
                <button
                  key={alb.id}
                  type="button"
                  onClick={() => handleOpenAlbum(alb.id)}
                  className="fc-card rounded-2xl p-2.5 text-left space-y-2"
                >
                  <div
                    className="w-full aspect-square rounded-xl flex items-center justify-center text-white"
                    style={{ background: alb.gradient || 'var(--fc-dark-hero-bg)' }}
                  >
                    <Disc3 size={28} />
                  </div>
                  <p className="text-xs font-bold text-text-main truncate">{alb.title}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
            Tracks ({matchedTracks.length})
          </h3>
          {matchedTracks.map((tr) => (
            <div key={tr.id} className="fc-card rounded-2xl p-2.5 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => playTrack(tr, matchedTracks, { openPlayer: true })}
                className="flex-1 flex items-center gap-2.5 min-w-0 text-left"
              >
                <div
                  className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-white"
                  style={{ background: tr.gradient || 'var(--fc-dark-hero-bg)' }}
                >
                  <Music2 size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-text-main truncate">{tr.title}</p>
                  <p className="text-[11px] text-text-muted truncate">
                    {formatTrackSubtitle(tr, albumsById)} • {formatDuration(tr.durationSec)}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => queueNext(tr)}
                className="w-8 h-8 rounded-full fc-accent-soft text-accent-violet flex items-center justify-center shrink-0"
              >
                <Plus size={14} />
              </button>
            </div>
          ))}
        </section>
      </div>
    );
  }

  /* -------------------- SUB-SCREEN: ALBUM DETAIL -------------------- */
  if (subScreen === 'album') {
    const album = albumsById[selectedId];
    if (!album) {
      setSubScreen('home');
      return null;
    }
    const albumTracks = (catalog.tracks || []).filter((t) => t.primaryAlbumId === album.id);
    const allSaved = albumTracks.length > 0 && albumTracks.every((t) => Boolean(offlineIndex[t.id]));

    return (
      <div className="space-y-4 animate-fade-in">
        <button
          type="button"
          onClick={() => setSubScreen('home')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-text-muted hover:text-text-main"
        >
          <ChevronLeft size={16} /> Back to Audio Home
        </button>

        <div
          className="rounded-3xl p-5 text-white shadow-xl space-y-4"
          style={{ background: album.gradient || 'var(--fc-dark-hero-bg)' }}
        >
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-black/25 border border-white/15 flex items-center justify-center shrink-0">
              <Disc3 size={34} />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded-full">
                Album • {album.languageLabel || 'Worship'}
              </span>
              <h2 className="text-lg font-extrabold leading-tight mt-1">{album.title}</h2>
              {album.subtitle && <p className="text-xs text-white/75 mt-0.5">{album.subtitle}</p>}
              <p className="text-[11px] text-white/65 mt-1">{albumTracks.length} songs</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playTrackList(albumTracks, 0, { openPlayer: true })}
              className="flex-1 py-2.5 rounded-full bg-white text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 shadow"
            >
              <Play size={14} className="fill-current" /> Play All
            </button>
            <button
              type="button"
              onClick={() => {
                const shuffled = [...albumTracks].sort(() => Math.random() - 0.5);
                playTrackList(shuffled, 0, { openPlayer: true });
              }}
              className="px-4 py-2.5 rounded-full bg-black/25 border border-white/20 text-xs font-bold flex items-center gap-1.5"
            >
              <Shuffle size={14} /> Shuffle
            </button>
            <button
              type="button"
              onClick={() => albumTracks.forEach((tr) => downloadTrack(tr))}
              className="w-10 h-10 rounded-full bg-black/25 border border-white/20 flex items-center justify-center"
              title="Download Album Offline"
            >
              {allSaved ? <Check size={16} className="text-emerald-300" /> : <Download size={16} />}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {albumTracks.map((tr, idx) => {
            const isCurr = currentTrack?.id === tr.id;
            const isLiked = likedIds.includes(tr.id);
            const saved = Boolean(offlineIndex[tr.id]);
            const pct = downloadProgress[tr.id];
            return (
              <div
                key={tr.id}
                className={`fc-card rounded-2xl p-3 flex items-center justify-between gap-2.5 ${
                  isCurr ? 'ring-1 ring-[var(--accent-violet)]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => playTrackList(albumTracks, idx, { openPlayer: true })}
                  className="flex-1 flex items-center gap-3 min-w-0 text-left"
                >
                  <span className="w-6 text-center text-xs font-bold text-text-muted">
                    {tr.trackNo || idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className={`text-xs font-bold truncate ${isCurr ? 'text-accent-violet' : 'text-text-main'}`}>
                      {tr.title}
                    </p>
                    <p className="text-[11px] text-text-muted truncate">
                      {formatTrackSubtitle(tr, albumsById)} • {formatDuration(tr.durationSec)}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleLike(tr.id)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      isLiked ? 'text-rose-500' : 'text-text-muted'
                    }`}
                  >
                    <Heart size={14} className={isLiked ? 'fill-current' : ''} />
                  </button>
                  <button
                    type="button"
                    onClick={() => (saved ? removeOffline(tr.id) : downloadTrack(tr))}
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      saved ? 'text-emerald-500' : 'text-text-muted'
                    }`}
                  >
                    {pct !== undefined ? (
                      <span className="text-[10px] font-bold">{pct}%</span>
                    ) : saved ? (
                      <Check size={14} />
                    ) : (
                      <Download size={14} />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* -------------------- SUB-SCREEN: ARTIST DETAIL -------------------- */
  if (subScreen === 'artist') {
    const artist = artistsById[selectedId];
    if (!artist) {
      setSubScreen('home');
      return null;
    }
    const artistTracks = (catalog.tracks || []).filter((t) => (t.artistIds || []).includes(artist.id));
    const isFollowed = followedArtistIds.includes(artist.id);

    return (
      <div className="space-y-4 animate-fade-in">
        <button
          type="button"
          onClick={() => setSubScreen('home')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-text-muted hover:text-text-main"
        >
          <ChevronLeft size={16} /> Back to Audio Home
        </button>

        <div
          className="rounded-3xl p-5 text-white shadow-xl space-y-3"
          style={{ background: artist.gradient || 'var(--fc-dark-hero-bg)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2.5 py-0.5 rounded-full">
                {artist.verified ? 'Verified Ministry' : 'Worship Artist'}
              </span>
              <h2 className="text-xl font-extrabold mt-1">{artist.name}</h2>
              <p className="text-xs text-white/75">{artist.monthlyListeners} monthly listeners</p>
            </div>
            <button
              type="button"
              onClick={() => toggleFollowArtist(artist.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 ${
                isFollowed ? 'bg-white text-slate-950' : 'bg-black/25 border border-white/20 text-white'
              }`}
            >
              {isFollowed ? <UserCheck size={14} /> : <UserPlus size={14} />}
              {isFollowed ? 'Following' : 'Follow'}
            </button>
          </div>
          {artist.bio && <p className="text-xs text-white/80 leading-relaxed">{artist.bio}</p>}
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
            Popular Songs
          </h3>
          {artistTracks.map((tr, i) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => playTrackList(artistTracks, i, { openPlayer: true })}
              className="w-full fc-card rounded-2xl p-3 flex items-center gap-3 text-left"
            >
              <div
                className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-white"
                style={{ background: tr.gradient || 'var(--fc-dark-hero-bg)' }}
              >
                <Music2 size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-text-main truncate">{tr.title}</p>
                <p className="text-[11px] text-text-muted truncate">{formatDuration(tr.durationSec)}</p>
              </div>
              <Play size={15} className="text-accent-violet shrink-0" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  /* -------------------- SUB-SCREEN: PLAYLIST & CHURCH SETLIST (.PPTX) -------------------- */
  if (subScreen === 'playlist') {
    const playlist =
      (catalog.curatedPlaylists || []).find((p) => p.id === selectedId) ||
      userPlaylists.find((p) => p.id === selectedId);
    if (!playlist) {
      setSubScreen('home');
      return null;
    }
    const plTracks = (playlist.trackIds || []).map((id) => tracksById[id]).filter(Boolean);

    return (
      <div className="space-y-4 animate-fade-in">
        <button
          type="button"
          onClick={() => setSubScreen('home')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-text-muted hover:text-text-main"
        >
          <ChevronLeft size={16} /> Back to Audio Home
        </button>

        <div
          className="rounded-3xl p-5 text-white shadow-xl space-y-3.5"
          style={{ background: playlist.gradient || 'var(--fc-dark-hero-bg)' }}
        >
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2.5 py-0.5 rounded-full">
              {playlist.kind === 'curated' ? 'Curated Mix' : 'Your Worship Setlist'}
            </span>
            <h2 className="text-xl font-extrabold mt-1">{playlist.title}</h2>
            <p className="text-xs text-white/75">{plTracks.length} songs</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => playTrackList(plTracks, 0, { openPlayer: true })}
              className="flex-1 py-2.5 rounded-full bg-white text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Play size={14} className="fill-current" /> Play Setlist
            </button>

            <button
              type="button"
              onClick={async () => {
                setExportStatus('Exporting slides...');
                await exportAudioPlaylistToPptx(playlist, tracksById, albumsById);
                setExportStatus('Setlist .pptx downloaded!');
                setTimeout(() => setExportStatus(null), 2500);
              }}
              className="px-3.5 py-2.5 rounded-full bg-black/25 border border-white/20 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet size={14} /> Export .pptx
            </button>
          </div>
          {exportStatus && <p className="text-[11px] font-bold text-amber-200">{exportStatus}</p>}
        </div>

        <div className="space-y-2">
          {plTracks.map((tr, i) => (
            <div key={tr.id} className="fc-card rounded-2xl p-3 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => playTrackList(plTracks, i, { openPlayer: true })}
                className="flex-1 flex items-center gap-3 min-w-0 text-left"
              >
                <span className="w-5 text-center text-xs font-bold text-text-muted">{i + 1}</span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-text-main truncate">{tr.title}</p>
                  <p className="text-[11px] text-text-muted truncate">
                    {formatTrackSubtitle(tr, albumsById)} • {formatDuration(tr.durationSec)}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => queueNext(tr)}
                className="w-8 h-8 rounded-full fc-accent-soft text-accent-violet flex items-center justify-center"
              >
                <Plus size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* -------------------- MAIN AUDIO HOME -------------------- */
  return (
    <div className="space-y-5 animate-fade-in">
      {/* Search Bar Trigger */}
      <button
        type="button"
        onClick={() => setSubScreen('search')}
        className="w-full fc-card rounded-2xl px-4 py-2.5 flex items-center gap-2.5 text-left"
      >
        <SearchIcon size={15} className="text-text-muted" />
        <span className="text-xs text-text-muted flex-1">Search audio songs, albums, Bible refs...</span>
        {catalogLoading && <span className="text-[10px] font-bold text-accent-violet">Syncing...</span>}
      </button>

      {/* Quick-Play 2x2 Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() =>
            likedTracks.length > 0 && playTrackList(likedTracks, 0, { openPlayer: true })
          }
          className="fc-card rounded-2xl p-2.5 flex items-center gap-2.5 text-left active:scale-[0.98]"
        >
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
            <Heart size={18} className="fill-current" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-text-main truncate">Liked Audio</p>
            <p className="text-[10px] text-text-muted">{likedTracks.length} songs</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            downloadedTracks.length > 0 && playTrackList(downloadedTracks, 0, { openPlayer: true })
          }
          className="fc-card rounded-2xl p-2.5 flex items-center gap-2.5 text-left active:scale-[0.98]"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
            <Download size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-text-main truncate">Offline Ready</p>
            <p className="text-[10px] text-text-muted">{downloadedTracks.length} saved</p>
          </div>
        </button>
      </div>

      {/* Layer 2: Catalog-Derived Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {vm.filterPills.map((pill) => (
          <button
            key={pill}
            type="button"
            onClick={() => setActiveFilter(pill)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
              activeFilter === pill ? 'fc-accent-bg shadow-sm' : 'fc-card text-text-muted'
            }`}
          >
            {pill}
          </button>
        ))}
      </div>

      {/* Albums Shelf */}
      {vm.filteredAlbums.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Worship Albums
            </h3>
            <span className="text-[11px] font-semibold text-text-muted">
              {vm.filteredAlbums.length} albums
            </span>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {vm.filteredAlbums.map((alb) => (
              <button
                key={alb.id}
                type="button"
                onClick={() => handleOpenAlbum(alb.id)}
                className="w-[144px] shrink-0 fc-card rounded-2xl p-2.5 text-left space-y-2 active:scale-[0.98]"
              >
                <div
                  className="w-full aspect-square rounded-xl flex items-center justify-center text-white shadow-sm overflow-hidden"
                  style={{ background: alb.gradient || 'var(--fc-dark-hero-bg)' }}
                >
                  {alb.artworkUrl ? (
                    <img src={alb.artworkUrl} alt={alb.title} className="w-full h-full object-cover" />
                  ) : (
                    <Disc3 size={30} />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-text-main truncate">{alb.title}</p>
                  <p className="text-[11px] text-text-muted truncate">
                    {alb.artistNames?.length ? alb.artistNames[0] : alb.languageLabel || 'Worship'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Artists / Ministries (hidden cleanly if catalog has no attributed artists) */}
      {activeFilter === 'All' && vm.visibleArtists.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
            Ministries &amp; Artists
          </h3>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {vm.visibleArtists.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => handleOpenArtist(art.id)}
                className="w-20 shrink-0 flex flex-col items-center gap-1.5 text-center"
              >
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center text-white font-extrabold text-sm shadow"
                  style={{ background: art.gradient || 'var(--fc-dark-hero-bg)' }}
                >
                  {art.name.slice(0, 2).toUpperCase()}
                </div>
                <p className="text-[11px] font-bold text-text-main line-clamp-2 leading-tight">
                  {art.name}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Curated Mixes */}
      {activeFilter === 'All' && vm.curatedPlaylists.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Curated Mixes
            </h3>
            <span className="text-[11px] font-semibold text-accent-violet inline-flex items-center gap-1">
              <Sparkles size={11} /> Devotional
            </span>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {vm.curatedPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => handleOpenPlaylist(pl.id)}
                className="w-[140px] shrink-0 fc-card rounded-2xl p-2.5 text-left space-y-1.5"
              >
                <div
                  className="w-full aspect-square rounded-xl flex items-center justify-center text-white"
                  style={{ background: pl.gradient || 'var(--fc-dark-hero-bg)' }}
                >
                  <ListMusic size={26} />
                </div>
                <p className="text-xs font-bold text-text-main truncate">{pl.title}</p>
                <p className="text-[11px] text-text-muted truncate">
                  {pl.trackIds.length} songs • Curated
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Your Playlists & Setlists */}
      {activeFilter === 'All' && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Your Playlists &amp; Setlists
            </h3>
            <button
              type="button"
              onClick={() => setIsCreatingPl((v) => !v)}
              className="text-xs font-bold text-accent-violet"
            >
              + New Playlist
            </button>
          </div>

          {isCreatingPl && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newPlTitle.trim()) return;
                createUserPlaylist(newPlTitle.trim());
                setNewPlTitle('');
                setIsCreatingPl(false);
              }}
              className="fc-card rounded-2xl p-3 flex gap-2"
            >
              <input
                type="text"
                value={newPlTitle}
                onChange={(e) => setNewPlTitle(e.target.value)}
                placeholder="Sunday Worship Setlist..."
                className="flex-1 bg-transparent text-xs text-text-main placeholder:text-text-muted focus:outline-none"
                autoFocus
              />
              <button type="submit" className="px-3.5 py-1.5 rounded-xl fc-accent-bg text-xs font-bold">
                Save
              </button>
            </form>
          )}

          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {vm.userPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => handleOpenPlaylist(pl.id)}
                className="w-[140px] shrink-0 fc-card rounded-2xl p-2.5 text-left space-y-1.5"
              >
                <div
                  className="w-full aspect-square rounded-xl flex items-center justify-center text-white"
                  style={{ background: pl.gradient || 'var(--fc-dark-hero-bg)' }}
                >
                  <FileSpreadsheet size={24} />
                </div>
                <p className="text-xs font-bold text-text-main truncate">{pl.title}</p>
                <p className="text-[11px] text-text-muted truncate">
                  {pl.trackIds.length} songs • Setlist
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Standalone IndividualSongs: "Other Songs You May Like" */}
      {vm.individualTracks.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
              Other Songs You May Like
            </h3>
            <span className="text-[11px] font-semibold text-text-muted">
              {vm.individualTracks.length} tracks
            </span>
          </div>

          <div className="space-y-2">
            {vm.individualTracks.map((tr) => {
              const isCurr = currentTrack?.id === tr.id;
              const isLiked = likedIds.includes(tr.id);
              const saved = Boolean(offlineIndex[tr.id]);
              return (
                <div
                  key={tr.id}
                  className={`fc-card rounded-2xl p-2.5 flex items-center justify-between gap-2.5 ${
                    isCurr ? 'ring-1 ring-[var(--accent-violet)]' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => playTrack(tr, vm.individualTracks, { openPlayer: true })}
                    className="flex-1 flex items-center gap-2.5 min-w-0 text-left"
                  >
                    <div
                      className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center text-white shadow"
                      style={{ background: tr.gradient || 'var(--fc-dark-hero-bg)' }}
                    >
                      <Music2 size={17} />
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-bold truncate ${isCurr ? 'text-accent-violet' : 'text-text-main'}`}>
                        {tr.title}
                      </p>
                      <p className="text-[11px] text-text-muted truncate">
                        {formatTrackSubtitle(tr, albumsById)} • {formatDuration(tr.durationSec)}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {saved && (
                      <span className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                        <Check size={11} />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleLike(tr.id)}
                      className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        isLiked ? 'text-rose-500' : 'text-text-muted'
                      }`}
                    >
                      <Heart size={14} className={isLiked ? 'fill-current' : ''} />
                    </button>
                    <button
                      type="button"
                      onClick={() => queueNext(tr)}
                      className="w-8 h-8 rounded-full fc-accent-soft text-accent-violet flex items-center justify-center"
                      title="Add to Up Next"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

export default AudioPlayerRoot;
