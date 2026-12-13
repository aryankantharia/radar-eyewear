import React, { createContext, useContext, useEffect, useState } from 'react';
import type { FaceProfile } from '../types/faceProfile';
import { readStored, writeStored } from '../utils/storage';
import { validFaceProfile } from '../utils/profile';

interface FaceProfileContextValue {
  profile: FaceProfile | null;
  saveProfile: (profile: FaceProfile) => void;
  clearProfile: () => void;
  hasProfile: boolean;
}

const FaceProfileContext = createContext<FaceProfileContextValue | undefined>(undefined);
const STORAGE_KEY = 'radar.faceProfile.v1';

export function FaceProfileProvider({ children }: {children: React.ReactNode;}) {
  const [profile, setProfile] = useState<FaceProfile | null>(() => {
    try {
      return readStored<FaceProfile | null>(STORAGE_KEY, null, validFaceProfile);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    // BR08 / NFR04: only ever persist derived measurements after explicit
    // consent, never raw images. Deletable at any time via clearProfile.
    if (profile && profile.consentGiven) {
      writeStored(STORAGE_KEY, profile);
    } else {
      writeStored(STORAGE_KEY, null);
    }
  }, [profile]);

  const saveProfile = (next: FaceProfile) => { if(validFaceProfile(next)) setProfile(next); };
  const clearProfile = () => {
    setProfile(null);
    writeStored(STORAGE_KEY, null);
  };

  return (
    <FaceProfileContext.Provider value={{ profile, saveProfile, clearProfile, hasProfile: !!profile }}>
      {children}
    </FaceProfileContext.Provider>);

}

export function useFaceProfile(): FaceProfileContextValue {
  const ctx = useContext(FaceProfileContext);
  if (!ctx) throw new Error('useFaceProfile must be used within FaceProfileProvider');
  return ctx;
}
