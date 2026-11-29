import { DocumentCategory } from '../types';

export const DOCUMENT_CATEGORIES: { key: DocumentCategory; label: string; description: string }[] = [
  { key: 'student_aadhaar', label: 'Student Aadhaar Card', description: 'Aadhaar identity card of the applicant' },
  { key: 'parent_aadhaar', label: 'Parent Aadhaar Card', description: 'Aadhaar identity card of parent / guardian' },
  { key: 'bank_passbook', label: 'Bank Passbook (DBT-Seeded)', description: 'Bank passbook front page with Aadhaar-seeded account details' },
  { key: 'passport_photo', label: 'Passport Size Photograph', description: 'Recent formal passport photograph' },
  { key: 'caste_certificate', label: 'Caste / EWS Certificate', description: 'Government revenue verified caste / EWS certificate' },
  { key: 'income_certificate', label: 'Income Certificate', description: 'Revenue department verified family income certificate with RD number' },
  { key: 'domicile_certificate', label: 'Domicile Certificate', description: 'State residential / nativity certificate' },
  { key: 'transcript', label: 'Previous Year Mark Sheet', description: 'Official marks card or grade transcript' },
  { key: 'fee_receipt', label: 'Current Year Fee Receipt', description: 'Official paid tuition / admission fee receipt' },
  { key: 'bonafide_certificate', label: 'Bonafide Certificate', description: 'Institutional study certificate / bonafide student letter' },
  { key: 'student_id', label: 'College / School ID Card', description: 'Official institution identity card' },
  { key: 'udid_card', label: 'UDID Card (Disability)', description: 'Unique Disability ID card (if applicable)' },
  { key: 'resume', label: 'Resume / Curriculum Vitae', description: 'Professional resume / CV' },
  { key: 'address_proof', label: 'Address Proof', description: 'Permanent residential address documentation' },
  { key: 'other', label: 'Other Document', description: 'Miscellaneous supporting documentation' },
];

export const PROFILE_FIELD_LABELS: Record<string, string> = {
  full_name: 'Full Legal Name (as per Aadhaar)',
  aadhaar_number: '12-Digit Aadhaar Number',
  date_of_birth: 'Date of Birth',
  email: 'Email Address',
  phone: 'Mobile Number (Aadhaar Linked)',
  address_line: 'Permanent Address',
  city: 'City / District',
  state: 'State',
  postal_code: 'Postal PIN Code',
  student_level: 'Student Level (Pre-Matric / Post-Matric)',
  sats_id: 'SATS ID (Pre-Matric Student Achievement Tracking)',
  sslc_reg_number: 'SSLC / 10th Registration Number',
  college_reg_number: 'College / University Registration Number',
  institution: 'Enrolled College / University / School',
  degree: 'Course / Degree Program',
  branch: 'Branch / Specialization',
  semester: 'Current Semester / Academic Year',
  admission_mode: 'Admission Mode (Merit / Management / Quota)',
  residential_status: 'Residential Status (Day Scholar / Hosteller)',
  hostel_id: 'State Hostel Portal Registration Number',
  caste_rd_number: '15-Digit Caste Certificate RD Number',
  income_rd_number: '15-Digit Income Certificate RD Number',
  e_attestation_number: 'College Nodal Officer E-Attestation Number',
  fruits_id: 'FRUITS ID (Farmer Children Registration)',
  nsp_otr_number: 'NSP One-Time Registration (OTR) Number',
  labour_card_id: 'Building / Other Construction Workers (BOCW) Labour ID',
};

export const PROFILE_FIELD_KEYS = Object.keys(PROFILE_FIELD_LABELS) as (keyof typeof PROFILE_FIELD_LABELS)[];

export const DOCUMENT_CATEGORY_KEYS = DOCUMENT_CATEGORIES.map((c) => c.key);

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
];

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
