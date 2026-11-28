import { profileRepository } from '../repositories/profileRepository';
import { UserProfile } from '@unified-vault/shared';

export class ProfileService {
  public getProfile(userId: string): UserProfile {
    const profile = profileRepository.findByUserId(userId);
    if (!profile) {
      // Auto-create default placeholder
      return profileRepository.upsert({
        id: userId,
        full_name: '',
        email: '',
        phone: '',
      });
    }
    return profile;
  }

  public updateProfile(userId: string, data: Partial<UserProfile>): UserProfile {
    // Strictly enforce that the profile belongs to the authenticated user ID
    const sanitized: UserProfile = {
      id: userId,
      full_name: (data.full_name || '').trim(),
      email: (data.email || '').trim(),
      phone: (data.phone || '').trim(),
      aadhaar_number: (data.aadhaar_number || '').trim() || null,
      date_of_birth: data.date_of_birth || null,
      address_line: data.address_line || null,
      city: data.city || null,
      state: data.state || null,
      postal_code: data.postal_code || null,

      // Academic & Registration details
      student_level: data.student_level || null,
      sats_id: (data.sats_id || '').trim() || null,
      sslc_reg_number: (data.sslc_reg_number || '').trim() || null,
      college_reg_number: (data.college_reg_number || '').trim() || null,
      institution: data.institution || null,
      degree: data.degree || null,
      branch: data.branch || null,
      semester: data.semester || null,
      admission_mode: data.admission_mode || null,
      residential_status: data.residential_status || null,
      hostel_id: (data.hostel_id || '').trim() || null,

      // Certificates & RD numbers
      caste_rd_number: (data.caste_rd_number || '').trim() || null,
      income_rd_number: (data.income_rd_number || '').trim() || null,
      e_attestation_number: (data.e_attestation_number || '').trim() || null,

      // Additional Identifiers
      fruits_id: (data.fruits_id || '').trim() || null,
      nsp_otr_number: (data.nsp_otr_number || '').trim() || null,
      labour_card_id: (data.labour_card_id || '').trim() || null,
    };

    if (!sanitized.full_name) {
      const error: any = new Error('Full legal name is required');
      error.status = 400;
      error.code = 'VALIDATION_ERROR';
      throw error;
    }

    return profileRepository.upsert(sanitized);
  }
}

export const profileService = new ProfileService();
