import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  ACTIVE_PROFILE_KEY,
  DEFAULT_AVATAR,
  KIDS_AVATAR,
  MAX_PROFILES,
  clearProfileData,
  initializeProfiles,
  saveProfilesList,
} from '../utils/profileStorage';

const ProfileContext = createContext(null);

const syncLegacyUserMirror = (profile) => {
  try {
    if (profile) {
      localStorage.setItem(
        'user',
        JSON.stringify({
          id: profile.id,
          name: profile.name,
          profilePic: profile.avatar || DEFAULT_AVATAR,
          isKids: Boolean(profile.isKids),
        })
      );
    } else {
      localStorage.removeItem('user');
    }
  } catch {
    // Ignore storage errors
  }
};

export function ProfileProvider({ children }) {
  const [profiles, setProfiles] = useState(() => initializeProfiles());
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;

  const [activeProfileId, setActiveProfileId] = useState(() => {
    try {
      // Clear any legacy persistent active profile so every new website visit asks "Who's watching?"
      localStorage.removeItem(ACTIVE_PROFILE_KEY);
      const savedId = sessionStorage.getItem(ACTIVE_PROFILE_KEY) || '';
      const initialList = initializeProfiles();
      if (savedId && initialList.some((p) => p.id === savedId)) {
        return savedId;
      }
      return '';
    } catch {
      return '';
    }
  });

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || null,
    [profiles, activeProfileId]
  );

  useEffect(() => {
    if (activeProfile) {
      syncLegacyUserMirror(activeProfile);
    }
  }, [activeProfile]);

  const selectProfile = useCallback((profileId) => {
    const target = profilesRef.current.find((p) => p.id === profileId);
    if (!target) return null;
    setActiveProfileId(target.id);
    try {
      sessionStorage.setItem(ACTIVE_PROFILE_KEY, target.id);
    } catch (err) {
      console.warn('Unable to save active profile id:', err);
    }
    syncLegacyUserMirror(target);
    return target;
  }, []);

  const switchProfile = useCallback(() => {
    setActiveProfileId('');
    try {
      sessionStorage.removeItem(ACTIVE_PROFILE_KEY);
      localStorage.removeItem(ACTIVE_PROFILE_KEY);
    } catch {
      // Ignore storage error
    }
  }, []);

  const addProfile = useCallback(
    ({ name, avatar, isKids = false }) => {
      if (profiles.length >= MAX_PROFILES) return null;
      const trimmedName = (name || '').trim() || `Profile ${profiles.length + 1}`;
      const newProfile = {
        id: `p_${Date.now().toString(36)}`,
        name: trimmedName,
        avatar: avatar || (isKids ? KIDS_AVATAR : DEFAULT_AVATAR),
        isKids: Boolean(isKids),
        createdAt: Date.now(),
      };
      const updated = [...profilesRef.current, newProfile];
      profilesRef.current = updated;
      setProfiles(updated);
      saveProfilesList(updated);
      return newProfile;
    },
    [profiles]
  );

  const updateProfile = useCallback(
    (profileId, patch) => {
      let updatedTarget = null;
      setProfiles((prev) => {
        const next = prev.map((profile) => {
          if (profile.id !== profileId) return profile;
          updatedTarget = {
            ...profile,
            ...patch,
            name: patch.name !== undefined ? patch.name.trim() || profile.name : profile.name,
          };
          return updatedTarget;
        });
        saveProfilesList(next);
        return next;
      });
      if (updatedTarget && profileId === activeProfileId) {
        syncLegacyUserMirror(updatedTarget);
      }
      return updatedTarget;
    },
    [activeProfileId]
  );

  const deleteProfile = useCallback(
    (profileId) => {
      if (profiles.length <= 1) return false;
      const remaining = profiles.filter((p) => p.id !== profileId);
      if (remaining.length === profiles.length) return false;

      setProfiles(remaining);
      saveProfilesList(remaining);
      clearProfileData(profileId);

      if (activeProfileId === profileId) {
        setActiveProfileId('');
        try {
          sessionStorage.removeItem(ACTIVE_PROFILE_KEY);
          localStorage.removeItem(ACTIVE_PROFILE_KEY);
        } catch {
          // Ignore storage error
        }
        syncLegacyUserMirror(null);
      }
      return true;
    },
    [profiles, activeProfileId]
  );

  const value = useMemo(
    () => ({
      profiles,
      activeProfile,
      activeProfileId,
      canAddMore: profiles.length < MAX_PROFILES,
      selectProfile,
      switchProfile,
      addProfile,
      updateProfile,
      deleteProfile,
    }),
    [
      profiles,
      activeProfile,
      activeProfileId,
      selectProfile,
      switchProfile,
      addProfile,
      updateProfile,
      deleteProfile,
    ]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error('useProfile must be used inside ProfileProvider');
  }
  return ctx;
}
