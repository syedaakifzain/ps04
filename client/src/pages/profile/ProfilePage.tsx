import React, { useState, useEffect } from 'react';
import { api } from '../../services/apiClient';
import { UserProfile } from '@unified-vault/shared';
import { UserCheck, Sparkles, CheckCircle2, AlertCircle, Save, Eye, EyeOff, ShieldAlert } from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<Partial<UserProfile>>({
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    address_line: '',
    city: '',
    state: '',
    postal_code: '',
    institution: '',
    degree: '',
    branch: '',
    semester: '',
  });

  const [showAadhaar, setShowAadhaar] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.getProfile();
        if (res.profile) {
          setProfile(res.profile);
        }
      } catch (err: any) {
        setErrorMsg('Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleChange = (field: keyof UserProfile, value: string) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const handleFillSyntheticDemo = () => {
    setProfile({
      full_name: 'Aarav Sharma',
      email: profile.email || 'aarav.sharma@example.edu',
      phone: '+91 98765 43210',
      aadhaar_number: '5489 1234 9876',
      date_of_birth: '2003-08-15',
      address_line: '42, Tech Park Residency, 100ft Road, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      postal_code: '560038',

      // Academic details
      student_level: 'post_matric',
      sats_id: 'SATS-KA-2024-88912',
      sslc_reg_number: '2019-SSLC-847291',
      college_reg_number: '1SI21CS042',
      institution: 'State Institute of Engineering & Technology',
      degree: 'Bachelor of Technology (B.Tech)',
      branch: 'Computer Science and Engineering',
      semester: '6th Semester',
      admission_mode: 'Merit (Government Quota CET)',
      residential_status: 'hosteller',
      hostel_id: 'SHP-BLR-HST-2025-091',

      // Certificate Verification RD numbers
      caste_rd_number: 'RD0038472910482',
      income_rd_number: 'RD0091827461947',
      e_attestation_number: 'E-ATT-2026-SIET-994',

      // Additional Identifiers
      fruits_id: 'FRUITS-KA-99281',
      nsp_otr_number: 'NSP2026OTR883190',
      labour_card_id: 'KBOCW-BLR-48192',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const res = await api.updateProfile(profile);
      setProfile(res.profile);
      setSuccessMsg('Identity profile updated successfully and securely persisted.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Synthetic Demonstration Environment Banner */}
      <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center gap-2.5 text-amber-800 text-xs">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="font-medium">
          <strong>Notice:</strong> Synthetic Demonstration Environment — No real PII stored. All data, Aadhaar numbers, and certificates are mock records for hackathon evaluation.
        </span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 font-semibold text-xs uppercase tracking-wider mb-1">
            <UserCheck className="w-4 h-4" />
            <span>Master Identity Record</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Personal & Academic Profile</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Maintain your master verified attributes for instant application form autofill and selective disclosure.
          </p>
        </div>

        <button
          type="button"
          onClick={handleFillSyntheticDemo}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-semibold rounded-xl transition-colors shrink-0"
        >
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <span>Autofill Sample Profile</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Personal Details */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">1. Personal & Contact Identity</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Legal Name *</label>
              <input
                type="text"
                required
                value={profile.full_name || ''}
                onChange={(e) => handleChange('full_name', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Aarav Sharma"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={profile.email || ''}
                onChange={(e) => handleChange('email', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="aarav.sharma@example.edu"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                value={profile.phone || ''}
                onChange={(e) => handleChange('phone', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="+91 98765 43210"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
              <input
                type="date"
                value={profile.date_of_birth || ''}
                onChange={(e) => handleChange('date_of_birth', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">12-Digit Aadhaar Number</label>
                {profile.aadhaar_number && (
                  <button
                    type="button"
                    onClick={() => setShowAadhaar(!showAadhaar)}
                    className="text-[11px] text-emerald-600 hover:text-emerald-700 font-medium inline-flex items-center gap-1"
                  >
                    {showAadhaar ? (
                      <>
                        <EyeOff className="w-3 h-3" /> Hide
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" /> Reveal
                      </>
                    )}
                  </button>
                )}
              </div>
              <input
                type={showAadhaar ? 'text' : 'password'}
                value={
                  showAadhaar
                    ? (profile.aadhaar_number || '')
                    : (profile.aadhaar_number ? `•••• •••• ${profile.aadhaar_number.replace(/\s+/g, '').slice(-4)}` : '')
                }
                onChange={(e) => {
                  if (showAadhaar) {
                    handleChange('aadhaar_number', e.target.value);
                  }
                }}
                onFocus={() => {
                  if (!showAadhaar && profile.aadhaar_number) {
                    setShowAadhaar(true);
                  }
                }}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="XXXX XXXX XXXX"
              />
            </div>
          </div>
        </div>

        {/* Academic Details */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">2. Academic Information & Registration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Student Level *</label>
              <select
                value={profile.student_level || 'post_matric'}
                onChange={(e) => handleChange('student_level', e.target.value as any)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="post_matric">Post-Matric Student (College / University / Diploma)</option>
                <option value="pre_matric">Pre-Matric Student (Standard 1 to 10)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {profile.student_level === 'pre_matric' ? 'SATS ID (Pre-Matric) *' : 'SATS ID (if available)'}
              </label>
              <input
                type="text"
                value={profile.sats_id || ''}
                onChange={(e) => handleChange('sats_id', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="e.g. SATS-KA-2024-88912"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">SSLC / 10th Registration Number</label>
              <input
                type="text"
                value={profile.sslc_reg_number || ''}
                onChange={(e) => handleChange('sslc_reg_number', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="e.g. 2019-SSLC-847291"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">College / University Registration Number</label>
              <input
                type="text"
                value={profile.college_reg_number || ''}
                onChange={(e) => handleChange('college_reg_number', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="e.g. 1SI21CS042"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">College / University / Institution</label>
              <input
                type="text"
                value={profile.institution || ''}
                onChange={(e) => handleChange('institution', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="State Institute of Engineering & Technology"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Degree / Course</label>
              <input
                type="text"
                value={profile.degree || ''}
                onChange={(e) => handleChange('degree', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="B.Tech"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch / Specialization</label>
              <input
                type="text"
                value={profile.branch || ''}
                onChange={(e) => handleChange('branch', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Computer Science & Engineering"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Semester / Year</label>
              <input
                type="text"
                value={profile.semester || ''}
                onChange={(e) => handleChange('semester', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="6th Semester"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admission Mode</label>
              <input
                type="text"
                value={profile.admission_mode || ''}
                onChange={(e) => handleChange('admission_mode', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="e.g. Merit / CET Quota / Management"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Residential Status</label>
              <select
                value={profile.residential_status || 'day_scholar'}
                onChange={(e) => handleChange('residential_status', e.target.value as any)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="day_scholar">Day Scholar</option>
                <option value="hosteller">Hosteller (State Hostel Portal)</option>
              </select>
            </div>

            {profile.residential_status === 'hosteller' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State Hostel Registration ID *</label>
                <input
                  type="text"
                  value={profile.hostel_id || ''}
                  onChange={(e) => handleChange('hostel_id', e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  placeholder="e.g. SHP-BLR-HST-2025-091"
                />
              </div>
            )}
          </div>
        </div>

        {/* Certificate Verification & RD Numbers */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">3. Certificate Verification (Revenue Dept RD Numbers & E-Attestation)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">15-Digit Caste Certificate RD Number</label>
              <input
                type="text"
                maxLength={15}
                value={profile.caste_rd_number || ''}
                onChange={(e) => handleChange('caste_rd_number', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="RD0000000000000"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">15-Digit Income Certificate RD Number</label>
              <input
                type="text"
                maxLength={15}
                value={profile.income_rd_number || ''}
                onChange={(e) => handleChange('income_rd_number', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="RD0000000000000"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">College Nodal E-Attestation Number</label>
              <input
                type="text"
                value={profile.e_attestation_number || ''}
                onChange={(e) => handleChange('e_attestation_number', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="e.g. E-ATT-2026-SIET-994"
              />
            </div>
          </div>
        </div>

        {/* Additional Identifiers */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">4. Additional Welfare & Departmental Identifiers</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">FRUITS ID (Farmer Children)</label>
              <input
                type="text"
                value={profile.fruits_id || ''}
                onChange={(e) => handleChange('fruits_id', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="e.g. FRUITS-KA-99281"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NSP OTR Number (Mandatory for SC/ST/OBC)</label>
              <input
                type="text"
                value={profile.nsp_otr_number || ''}
                onChange={(e) => handleChange('nsp_otr_number', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="e.g. NSP2026OTR883190"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Labour / Construction Card ID</label>
              <input
                type="text"
                value={profile.labour_card_id || ''}
                onChange={(e) => handleChange('labour_card_id', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                placeholder="e.g. KBOCW-BLR-48192"
              />
            </div>
          </div>
        </div>

        {/* Address Details */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">3. Residential Address</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address</label>
              <input
                type="text"
                value={profile.address_line || ''}
                onChange={(e) => handleChange('address_line', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="42, Indiranagar 100ft Road"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={profile.city || ''}
                onChange={(e) => handleChange('city', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Bengaluru"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
              <input
                type="text"
                value={profile.state || ''}
                onChange={(e) => handleChange('state', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Karnataka"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">PIN / Postal Code</label>
              <input
                type="text"
                value={profile.postal_code || ''}
                onChange={(e) => handleChange('postal_code', e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="560038"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-sm transition-all shadow-md disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Persisting Profile...' : 'Save & Persist Profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
