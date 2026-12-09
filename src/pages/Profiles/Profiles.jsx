import React, { useState, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useProfile } from '../../context/ProfileContext';
import { DEFAULT_AVATAR, KIDS_AVATAR, PRESET_AVATARS } from '../../utils/profileStorage';

export default function Profiles() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    profiles,
    activeProfileId,
    canAddMore,
    selectProfile,
    addProfile,
    updateProfile,
    deleteProfile,
  } = useProfile();

  const [isManaging, setIsManaging] = useState(false);
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit' | null
  const [editingId, setEditingId] = useState(null);
  const [nameInput, setNameInput] = useState('');
  const [avatarInput, setAvatarInput] = useState(DEFAULT_AVATAR);
  const [isKidsInput, setIsKidsInput] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const fromPath = location.state?.from?.pathname;
  const isAuthOrProfileLoop =
    !fromPath ||
    fromPath.startsWith('/profiles') ||
    fromPath.startsWith('/profile') ||
    fromPath.startsWith('/login') ||
    fromPath.startsWith('/signup');

  const redirectTarget = isAuthOrProfileLoop
    ? '/'
    : `${fromPath}${location.state?.from?.search || ''}`;

  const handleSelectProfile = (profile) => {
    if (isManaging) {
      openEditModal(profile);
      return;
    }
    selectProfile(profile.id);
    navigate(redirectTarget, { replace: true });
  };

  const openAddModal = () => {
    setError('');
    setModalMode('add');
    setEditingId(null);
    setNameInput('');
    setAvatarInput(DEFAULT_AVATAR);
    setIsKidsInput(false);
  };

  const openEditModal = (profile) => {
    setError('');
    setModalMode('edit');
    setEditingId(profile.id);
    setNameInput(profile.name || '');
    setAvatarInput(profile.avatar || DEFAULT_AVATAR);
    setIsKidsInput(Boolean(profile.isKids));
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingId(null);
    setError('');
  };

  const handleUploadPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setAvatarInput(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveModal = (e) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setError('Please enter a profile name.');
      return;
    }

    if (modalMode === 'add') {
      const created = addProfile({
        name: trimmed,
        avatar: avatarInput || (isKidsInput ? KIDS_AVATAR : DEFAULT_AVATAR),
        isKids: isKidsInput,
      });
      closeModal();
      if (created && !isManaging) {
        selectProfile(created.id);
        navigate(redirectTarget, { replace: true });
      }
      return;
    }

    if (modalMode === 'edit' && editingId) {
      updateProfile(editingId, {
        name: trimmed,
        avatar: avatarInput || DEFAULT_AVATAR,
        isKids: isKidsInput,
      });
      closeModal();
    }
  };

  const handleDeleteProfile = () => {
    if (!editingId || profiles.length <= 1) return;
    deleteProfile(editingId);
    closeModal();
  };

  return (
    <div className="min-h-dvh bg-[#07070a] text-white relative overflow-hidden flex flex-col">
      {/* Ambient Background Glow */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_75%_60%_at_50%_-10%,rgba(229,9,20,0.16),transparent)]" />

      {/* Top Header */}
      <header className="relative z-10 w-full max-w-[1400px] mx-auto px-5 sm:px-8 md:px-12 h-16 sm:h-20 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/cineflix.png"
            alt="CineFlix"
            className="h-8 sm:h-10 object-contain"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>

        {activeProfileId && (
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/15 text-xs sm:text-sm font-semibold text-gray-200 active:scale-95 md:hover:bg-white/15 md:hover:text-white transition cursor-pointer"
          >
            Back to Home
          </button>
        )}
      </header>

      {/* Main Centered Profiles Stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-8 sm:py-12">
        <div className="w-full max-w-4xl text-center">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.25em] text-[#E50914] mb-2">
            {isManaging ? 'Edit Profiles' : 'Whatever our souls are made of, his and mine are the same.'}
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white mb-8 sm:mb-12">
            {isManaging ? 'Manage Profiles' : "Who's watching?"}
          </h1>

          {/* Profiles Grid */}
          <div className="flex flex-wrap items-start justify-center gap-5 sm:gap-7 md:gap-9 mb-10 sm:mb-14">
            {profiles.map((profile) => {
              const isCurrent = profile.id === activeProfileId;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleSelectProfile(profile)}
                  className="group relative z-10 flex flex-col items-center gap-2.5 sm:gap-3 w-[104px] sm:w-[132px] md:w-[148px] cursor-pointer touch-manipulation select-none focus-visible:outline-none"
                >
                  <div
                    className={`
                      relative w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36
                      rounded-2xl overflow-hidden bg-[#12121b]
                      border-2 transition-transform duration-200
                      group-active:scale-95
                      md:group-hover:scale-105 md:group-hover:border-white
                      ${
                        isCurrent && !isManaging
                          ? 'border-[#E50914] shadow-[0_0_25px_rgba(229,9,20,0.35)]'
                          : 'border-white/15'
                      }
                    `}
                  >
                    <img
                      src={profile.avatar || DEFAULT_AVATAR}
                      alt={profile.name}
                      draggable="false"
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_AVATAR;
                      }}
                      className={`w-full h-full object-cover ${isManaging ? 'opacity-45' : ''}`}
                    />

                    {/* Kids Badge */}
                    {profile.isKids && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-gradient-to-r from-amber-400 to-rose-500 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-black shadow">
                        Kids
                      </span>
                    )}

                    {/* Manage Edit Overlay */}
                    {isManaging && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                        <span className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-white/80 bg-black/70 flex items-center justify-center text-white shadow-lg">
                          <i className="fa-solid fa-pen text-sm sm:text-base" />
                        </span>
                      </div>
                    )}
                  </div>

                  <span className="text-sm sm:text-base font-semibold text-gray-300 md:group-hover:text-white truncate max-w-full transition-colors">
                    {profile.name}
                  </span>
                </button>
              );
            })}

            {/* Add Profile Tile */}
            {canAddMore && (
              <button
                type="button"
                onClick={openAddModal}
                className="group flex flex-col items-center gap-2.5 sm:gap-3 w-[104px] sm:w-[132px] md:w-[148px] cursor-pointer focus-visible:outline-none"
              >
                <div
                  className="
                    w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36
                    rounded-2xl border-2 border-dashed border-white/25 bg-white/[0.03]
                    flex items-center justify-center
                    text-gray-400 transition-all duration-200
                    active:scale-95 active:bg-white/10
                    md:group-hover:border-white md:group-hover:bg-white/[0.08] md:group-hover:text-white md:group-hover:scale-105
                  "
                >
                  <i className="fa-solid fa-plus text-2xl sm:text-3xl" />
                </div>
                <span className="text-sm sm:text-base font-semibold text-gray-400 md:group-hover:text-white transition-colors">
                  Add Profile
                </span>
              </button>
            )}
          </div>

          {/* Manage Profiles Toggle Button */}
          <button
            type="button"
            onClick={() => setIsManaging((prev) => !prev)}
            className={`px-7 py-2.5 rounded-xl text-xs sm:text-sm font-bold uppercase tracking-[0.16em] transition cursor-pointer active:scale-95 ${
              isManaging
                ? 'bg-white text-black md:hover:bg-gray-200'
                : 'bg-white/[0.05] text-gray-300 border border-white/20 md:hover:border-white md:hover:text-white'
            }`}
          >
            {isManaging ? 'Done' : 'Manage Profiles'}
          </button>
        </div>
      </main>

      {/* Add / Edit Profile Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          onClick={closeModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#11111a] border border-white/15 p-6 sm:p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                {modalMode === 'add' ? 'Add Profile' : 'Edit Profile'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-white/[0.06] text-gray-300 flex items-center justify-center md:hover:bg-white/15 md:hover:text-white cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-sm" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-5">
              {error && (
                <div className="px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-medium">
                  {error}
                </div>
              )}

              {/* Preview + Name */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border border-white/20 shrink-0 bg-[#0b0b12]">
                  <img
                    src={avatarInput || DEFAULT_AVATAR}
                    alt="Selected avatar"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                    Profile Name
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="e.g. Alex, Family, Kids"
                    maxLength={24}
                    autoFocus
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>

              {/* Avatar Presets */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    Choose Avatar
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-semibold text-[#ff4d57] md:hover:text-red-300 cursor-pointer"
                  >
                    + Upload Photo
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadPhoto}
                    className="hidden"
                  />
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {PRESET_AVATARS.map((url, idx) => {
                    const selected = avatarInput === url;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setAvatarInput(url)}
                        className={`aspect-square rounded-lg overflow-hidden border-2 transition cursor-pointer ${
                          selected
                            ? 'border-[#E50914] scale-105'
                            : 'border-white/10 md:hover:border-white/40'
                        }`}
                      >
                        <img src={url} alt={`Avatar ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Kids Mode Toggle */}
              <label className="flex items-center justify-between px-3.5 py-3 rounded-xl bg-white/[0.04] border border-white/10 cursor-pointer">
                <div>
                  <p className="text-sm font-semibold text-white">Kids Profile</p>
                  <p className="text-xs text-gray-400">Separate Kids watchlist & continue watching</p>
                </div>
                <input
                  type="checkbox"
                  checked={isKidsInput}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsKidsInput(checked);
                    if (checked && avatarInput === DEFAULT_AVATAR) {
                      setAvatarInput(KIDS_AVATAR);
                    }
                  }}
                  className="w-4 h-4 accent-[#E50914] cursor-pointer"
                />
              </label>

              {/* Footer Buttons */}
              <div className="flex items-center justify-between gap-3 pt-2">
                {modalMode === 'edit' && profiles.length > 1 ? (
                  <button
                    type="button"
                    onClick={handleDeleteProfile}
                    className="px-4 py-2.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-xs sm:text-sm font-semibold active:scale-95 md:hover:bg-[#E50914] md:hover:text-white transition cursor-pointer"
                  >
                    Delete
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2.5 rounded-xl bg-white/[0.07] text-gray-200 text-xs sm:text-sm font-semibold active:scale-95 md:hover:bg-white/15 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#E50914] text-white text-xs sm:text-sm font-bold active:scale-95 md:hover:bg-[#f40612] transition cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
