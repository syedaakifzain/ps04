import { profileRepository } from '../repositories/profileRepository';
import { UserProfile } from '@unified-vault/shared';
import { HttpError } from '../utils/httpErrors';

export class ProfileService {
  public getProfile(userId: string): UserProfile {
    const profile = profileRepository.findByUserId(userId);
    if (!profile) {
      // Phase 2.1: Strictly read-only; return placeholder without mutating DB
      return {
        id: userId,
        full_name: '',
        email: '',
        phone: '',
      };
    }
    return profile;
  }

  public updateProfile(userId: string, data: Partial<UserProfile>): UserProfile {
    const existing = profileRepository.findByUserId(userId) || {
      id: userId,
      full_name: '',
      email: '',
      phone: '',
    };

    // Phase 2.1: PATCH-style merge semantics. Only keys present in data are updated.
    const merged: UserProfile = {
      ...existing,
      id: userId,
    };

    const keys = Object.keys(data) as (keyof UserProfile)[];
    for (const key of keys) {
      if (key === 'id') continue;
      const val = data[key];
      if (val !== undefined) {
        (merged as any)[key] = typeof val === 'string' ? val.trim() : val;
      }
    }

    if (!merged.full_name || merged.full_name.trim().length === 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Full legal name cannot be empty');
    }

    return profileRepository.upsert(merged);
  }
}

export const profileService = new ProfileService();
