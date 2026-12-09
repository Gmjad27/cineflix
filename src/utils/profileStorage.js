export const PROFILES_STORAGE_KEY = 'cineflix_profiles';
export const ACTIVE_PROFILE_KEY = 'cineflix_active_profile_id';
export const MAX_PROFILES = 5;

const AVATAR_BASE =
  'https://raw.githubusercontent.com/eueueue292/Fusion-Profile-Avatars/main';

const NETFLIX_CDN =
  'https://occ-0-8782-2219.1.nflxso.net/dnm/api/v6/vN7bi_My87NPKvsBoib006Llxzg';

const NETFLIX_CDN_ALT =
  'https://occ-0-3933-116.1.nflxso.net/dnm/api/v6/vN7bi_My87NPKvsBoib006Llxzg';

export const PRESET_AVATARS = [
  // ==========================================
  // CLASSIC NETFLIX AVATARS
  // ==========================================

  `${AVATAR_BASE}/Disney%2B/TV/addison.JPG`,
  'https://i.pinimg.com/736x/29/67/f2/2967f23492730d489fbc545098d5b1e5.jpg',
  'https://i.pinimg.com/736x/1d/c5/4f/1dc54fd681a5a629ae32e8e75ca43bcf.jpg',
  'https://i.pinimg.com/736x/73/1f/dd/731fdd122b46c3b9b34880e1b0c5cfa9.jpg',
  'https://i.pinimg.com/736x/12/2e/38/122e381c2b644f16e2cca5187902d6e5.jpg',
  'https://wallpapers.com/images/hd/netflix-profile-pictures-1000-x-1000-qo9h82134t9nv0j0.jpg',
  'https://wallpapers.com/images/hd/netflix-profile-pictures-1000-x-1000-88wkdmjrorckekha.jpg',
  'https://wallpapers.com/images/hd/netflix-profile-pictures-1000-x-1000-vnl1thqrh02x7ra2.jpg',
  'https://i.pinimg.com/1200x/f6/79/61/f67961b1002902cd8edf672ab26b0b62.jpg',
  'https://i.pinimg.com/736x/3e/05/4b/3e054bb2e775377fe0d45b787f46b980.jpg',

  // ==========================================
  // STRANGER THINGS
  // ==========================================

  // Eleven
  `${AVATAR_BASE}/Stranger%20Things/Eleven.PNG`,

  // Max Mayfield
  `${AVATAR_BASE}/Stranger%20Things/Max%20Mayfield.PNG`,

  // Nancy Wheeler
  `${AVATAR_BASE}/Stranger%20Things/Nancy%20Wheeler.PNG`,

  // Steve Harrington
  `${AVATAR_BASE}/Stranger%20Things/Steve%20Harrington.PNG`,

  // Billy Hargrove
  `${AVATAR_BASE}/Stranger%20Things/Billy%20Hargrove.PNG`,

  // Dustin Henderson
  `${AVATAR_BASE}/Stranger%20Things/Dustin%20Henderson.PNG`,

  // ==========================================
  // SQUID GAME
  // ==========================================

  // Front Man
  `${AVATAR_BASE}/Squid%20Game/Front%20Man.jpg`,

  // Seong Gi-hun
  `${AVATAR_BASE}/Squid%20Game/Player%20456.jpg`,

  // Ji-yeong
  `${AVATAR_BASE}/Squid%20Game/Ji-yeong.jpg`,

  // Kang No-eul
  `${AVATAR_BASE}/Squid%20Game/Kang%20No-eul.jpg`,

  // ==========================================
  // WEDNESDAY
  // ==========================================

  // Wednesday Addams
  `${NETFLIX_CDN}/AAAABS_fCAimFcSuIgnyvchWA3eNUjEsCsciKhhXfklGV3idvRbG7qu7YwPOCIyNrZNjkteloppY2M-9rXnuvUYXPqTIXh5GB9Ri_Q.png?r=02d`,

  // Enid Sinclair
  `${NETFLIX_CDN}/AAAABSXPwEmF1ALowNekM3-Uwn3C6sxfRrMDcs4b8KnmNQXc23gv5kjjYSnQEZvKtRN7RvnXVk-ynPqT_LTIeKqiBUOc-v06PRlbVQ.png?r=6c2`,

  // ==========================================
  // MONEY HEIST
  // ==========================================

  // The Professor
  `${NETFLIX_CDN}/AAAABYqQWXH98Pzf8msDpV2poLCKqSG4BOt4NoHMH-R6s0HYdbbXbUelr9AjwvYRiLT6p9bNQQNeIICa3d-Hsgyr663l-9aQaR1VTg.png?r=b38`,

  // Berlin
  `${NETFLIX_CDN}/AAAABXJL5OiMgZqLIwU3q4Xs8tsbDieQ4SyZ59Rpo1PCa3128dbRl5hIISzxENmDsYaBOy9y_Xvu9H5hPcL1uDNzuuYGGc1XMauFXg.png?r=cf8`,

  // Tokyo
  `${NETFLIX_CDN_ALT}/AAAABRIVtxA1PJtPvz-iRoR9T2FsPAxEux_f0k06Ko8_OuUylpVzicoCS8BX5Dk4pip3rgXOUozZVSVP25SRHdc7CoJCIuNGjerXpw.png?r=28c`,

  // Nairobi
  `${NETFLIX_CDN_ALT}/AAAABb207lFF_80tOattdCHqmYHW4OFRW819b4jpE78tLcXvr4iFwppYZAXcNKq1rqcx6Aig1IfE7EuQPRS7JFpzFW08kLIwhqAkNw.png?r=f92`,

  // ==========================================
  // AVATAR: THE LAST AIRBENDER
  // ==========================================

  // Aang
  `${AVATAR_BASE}/Avatar:%20The%20Last%20Airbender/Aang.PNG?v=2`,

  // Zuko
  `${AVATAR_BASE}/Avatar:%20The%20Last%20Airbender/Zuko.PNG?v=2`,

  // ==========================================
  // CYBERPUNK: EDGERUNNERS
  // ==========================================

  // David Martinez
  `${AVATAR_BASE}/Cyberpunk%20Edgerunners/David.png?v=67`,

  // Lucy
  `${AVATAR_BASE}/Cyberpunk%20Edgerunners/Lucy.png?raw=true`,
];


export const DEFAULT_AVATAR = PRESET_AVATARS[0];
export const KIDS_AVATAR = 'https://github.com/eueueue292/Fusion-Profile-Avatars/blob/main/Disney+/Animation/elsa.JPG?raw=true';

const safeParse = (raw, fallback) => {
  if (!raw || raw === 'undefined' || raw === 'null') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

export const getActiveProfileId = () => {
  try {
    return sessionStorage.getItem(ACTIVE_PROFILE_KEY) || '';
  } catch {
    return '';
  }
};

export const getMyListKey = (profileId) =>
  !profileId || profileId === 'main' ? 'El' : `El:${profileId}`;

export const getMyListDetailsKey = (profileId) =>
  !profileId || profileId === 'main' ? 'MyListDetails' : `MyListDetails:${profileId}`;

export const initializeProfiles = () => {
  const existing = safeParse(localStorage.getItem(PROFILES_STORAGE_KEY), null);
  if (Array.isArray(existing) && existing.length > 0) {
    const valid = existing
      .filter((p) => p && typeof p === 'object')
      .map((p, idx) => ({
        ...p,
        id: p.id ? String(p.id) : idx === 0 ? 'main' : `p_${idx}`,
        name: p.name || `Viewer ${idx + 1}`,
        avatar: p.avatar || (p.isKids ? KIDS_AVATAR : DEFAULT_AVATAR),
        isKids: Boolean(p.isKids),
      }));
    if (valid.length > 0) return valid;
  }

  // Migrate legacy user object if present from previous versions
  const legacyUser = safeParse(localStorage.getItem('user'), null);
  const starterProfiles = [
    {
      id: 'main',
      name: legacyUser?.name && legacyUser.name !== 'Guest User' ? legacyUser.name : 'Guest',
      avatar: legacyUser?.profilePic || DEFAULT_AVATAR,
      isKids: false,
      createdAt: Date.now(),
    },
    {
      id: 'kids',
      name: 'Kids',
      avatar: KIDS_AVATAR,
      isKids: true,
      createdAt: Date.now() + 1,
    },
  ];

  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(starterProfiles));
    // Clean up obsolete backend login artifacts
    localStorage.removeItem('token');
    if (legacyUser) {
      localStorage.setItem(
        'user',
        JSON.stringify({
          id: starterProfiles[0].id,
          name: starterProfiles[0].name,
          profilePic: starterProfiles[0].avatar,
          isKids: false,
        })
      );
    }
  } catch (err) {
    console.warn('Unable to initialize local profiles:', err);
  }

  return starterProfiles;
};

export const saveProfilesList = (profiles) => {
  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch (err) {
    console.warn('Unable to save profiles list:', err);
  }
};

export const clearProfileData = (profileId) => {
  if (!profileId || profileId === 'main') return;
  try {
    localStorage.removeItem(getMyListKey(profileId));
    localStorage.removeItem(getMyListDetailsKey(profileId));
    localStorage.removeItem(`continue-watching:${profileId}`);
    localStorage.removeItem(`watched-episodes:${profileId}`);
    const prefix = `cineflix:${profileId}:`;
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith(prefix)) {
        localStorage.removeItem(key);
      }
    });
  } catch (err) {
    console.warn('Unable to clear deleted profile data:', err);
  }
};
