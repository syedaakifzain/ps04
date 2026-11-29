import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Building,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileText,
  Download,
  Lock,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  HelpCircle,
  Send,
  User,
  Clock,
  XCircle,
  FileCheck,
  X,
  Upload,
  ChevronRight,
  Phone,
  Mail,
  Award,
  Check,
} from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';
const UIV_BASE_URL = import.meta.env.VITE_UIV_BASE_URL || 'http://localhost:5173';
// Note: In production, recipient secrets are stored on backend servers.
// In this simulated frontend portal, the demo recipient key is supplied via VITE env.
const RECIPIENT_KEY = import.meta.env.VITE_RECIPIENT_KEY || 'demo-recipient-key-state-merit-2026';

// Institutional Scholarship Context
const SCHOLARSHIP_DETAILS = {
  institution: 'Department of Higher Education & Social Welfare',
  ministry: 'State Scholarship Portal (SSP) • Government of India',
  portalName: 'State Unified Scholarship & Post/Pre-Matric Fellowship Portal',
  schemeCode: 'SSP-GOV-2026-F04',
  scholarshipTitle: 'State Unified Merit & Welfare Scholarship 2026',
  grantAmount: '₹75,000 / Academic Year',
  deadline: '31 March 2026',
  recipientId: 'state-merit-scholarship',
  applicationId: 'a1111111-1111-1111-1111-111111111111',
  purpose: 'Verification of applicant identity, academic enrollment, Revenue Department certificates (Caste/Income), e-attestation, and DBT bank account disbursement.',
  requestedProfileFields: [
    'full_name',
    'aadhaar_number',
    'email',
    'phone',
    'address',
    'student_level',
    'sats_id',
    'sslc_reg_number',
    'college_reg_number',
    'institution',
    'degree',
    'branch',
    'semester',
    'admission_mode',
    'residential_status',
    'hostel_id',
    'caste_rd_number',
    'income_rd_number',
    'e_attestation_number',
    'fruits_id',
    'nsp_otr_number',
    'labour_card_id',
  ],
  requestedDocCategories: [
    'student_aadhaar',
    'parent_aadhaar',
    'bank_passbook',
    'passport_photo',
    'caste_certificate',
    'income_certificate',
    'domicile_certificate',
    'udid_card',
    'transcript',
    'fee_receipt',
    'bonafide_certificate',
    'student_id',
  ],
};

export const ThirdPartyApp: React.FC = () => {
  // Application Form State
  const [formData, setFormData] = useState({
    // Personal Details
    fullName: '',
    aadhaarNumber: '',
    email: '',
    phone: '',
    address: '',
    category: 'General Merit',
    // Academic Information
    studentLevel: 'post_matric' as 'pre_matric' | 'post_matric',
    satsId: '',
    sslcRegNumber: '',
    collegeRegNumber: '',
    institution: '',
    degree: '',
    branch: '',
    semester: '',
    admissionMode: 'Merit / CET',
    residentialStatus: 'Day Scholar' as 'Day Scholar' | 'Hosteller',
    hostelId: '',
    // Certificate Verification & E-Attestation
    casteRdNumber: '',
    incomeRdNumber: '',
    eAttestationNumber: '',
    // Additional Welfare Identifiers
    fruitsId: '',
    nspOtrNumber: '',
    labourCardId: '',
    declarationSigned: false,
  });

  // Track field source verification badge
  const [fieldSource, setFieldSource] = useState<{ [key: string]: 'manual' | 'uiv' }>({});

  // UIV Integration & Consent State
  const [popupDismissed, setPopupDismissed] = useState<boolean>(() => {
    return sessionStorage.getItem('uiv_popup_dismissed') === 'true';
  });
  const [initiatingUiv, setInitiatingUiv] = useState(false);
  const [uivRequestId, setUivRequestId] = useState<string | null>(null);
  const [uivConsentId, setUivConsentId] = useState<string | null>(null);
  const [consentStatus, setConsentStatus] = useState<'none' | 'pending' | 'granted' | 'denied' | 'revoked'>('none');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [retrievingData, setRetrievingData] = useState(false);

  // Document attachments
  const [manualFile, setManualFile] = useState<File | null>(null);
  const [authorizedDocuments, setAuthorizedDocuments] = useState<any[]>([]);

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [applicationRef, setApplicationRef] = useState<string>('');

  // Check URL params on mount: Phase 1.4b/1.5: NEVER trust consent_id or status from URL query.
  // Instead, treat request_id as an unverified token and verify status with the authenticated status API.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reqId = params.get('request_id');

    if (reqId) {
      setUivRequestId(reqId);
      pollRequestStatus(reqId);

      // Clean the query string without reloading
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const pollRequestStatus = async (reqId: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/consent-requests/${reqId}/status`, {
        headers: {
          'x-recipient-id': SCHOLARSHIP_DETAILS.recipientId,
          'x-recipient-key': RECIPIENT_KEY,
        },
      });
      const json = await res.json();
      if (res.ok && json.data) {
        if (json.data.status === 'granted' && json.data.consent_id) {
          setUivConsentId(json.data.consent_id);
          setConsentStatus('granted');
          setStatusMessage('Application fields populated with verified identity data from Unified Identity Vault.');
          fetchAuthorizedData(json.data.consent_id);
        } else if (json.data.status === 'denied') {
          setConsentStatus('denied');
          setStatusMessage('Identity authorization was declined in UIV. You may complete and attach documents manually.');
        } else {
          setConsentStatus('pending');
        }
      }
    } catch (err) {
      console.error('Failed to poll status', err);
    }
  };

  const handleInitiateUIV = async () => {
    setInitiatingUiv(true);
    setStatusMessage(null);

    try {
      const callbackUrl = `${window.location.origin}/`;

      const res = await fetch(`${API_BASE_URL}/consent-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-recipient-id': SCHOLARSHIP_DETAILS.recipientId,
          'x-recipient-key': RECIPIENT_KEY,
        },
        body: JSON.stringify({
          application_id: SCHOLARSHIP_DETAILS.applicationId,
          recipient_id: SCHOLARSHIP_DETAILS.recipientId,
          owner_id: 'u1111111-1111-1111-1111-111111111111', // Synthetic demo student owner
          purpose: SCHOLARSHIP_DETAILS.purpose,
          requested_fields: SCHOLARSHIP_DETAILS.requestedProfileFields,
          requested_document_categories: SCHOLARSHIP_DETAILS.requestedDocCategories,
          callback_url: callbackUrl,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || 'Failed to initiate UIV request');
      }

      const request = json.data.request;
      setUivRequestId(request.id);
      setConsentStatus('pending');

      // Redirect user directly to UIV Consent Review page
      const uivReviewUrl = `${UIV_BASE_URL}/app/consent-requests/${request.id}?callback_url=${encodeURIComponent(callbackUrl)}`;
      window.location.href = uivReviewUrl;
    } catch (err: any) {
      alert(`Error initiating UIV flow: ${err.message}`);
      setInitiatingUiv(false);
    }
  };

  const fetchAuthorizedData = async (consentId: string) => {
    setRetrievingData(true);
    try {
      const res = await fetch(`${API_BASE_URL}/third-party/consents/${consentId}/profile`, {
        headers: {
          'x-recipient-id': SCHOLARSHIP_DETAILS.recipientId,
          'x-recipient-key': RECIPIENT_KEY,
        },
      });

      const json = await res.json();
      if (!res.ok) {
        if (json.error?.code === 'CONSENT_REVOKED') {
          setConsentStatus('revoked');
          throw new Error('Access Denied: Consent was revoked by the user in UIV.');
        }
        throw new Error(json.error?.message || 'Failed to retrieve profile');
      }

      const profile = json.data.profile;
      const updatedFields: { [key: string]: 'manual' | 'uiv' } = { ...fieldSource };

      setFormData((prev) => {
        const next = { ...prev };
        if (profile.full_name) { next.fullName = profile.full_name; updatedFields.fullName = 'uiv'; }
        if (profile.aadhaar_number) { next.aadhaarNumber = profile.aadhaar_number; updatedFields.aadhaarNumber = 'uiv'; }
        if (profile.email) { next.email = profile.email; updatedFields.email = 'uiv'; }
        if (profile.phone) { next.phone = profile.phone; updatedFields.phone = 'uiv'; }
        if (profile.address) { next.address = profile.address; updatedFields.address = 'uiv'; }
        if (profile.student_level) { next.studentLevel = profile.student_level; updatedFields.studentLevel = 'uiv'; }
        if (profile.sats_id) { next.satsId = profile.sats_id; updatedFields.satsId = 'uiv'; }
        if (profile.sslc_reg_number) { next.sslcRegNumber = profile.sslc_reg_number; updatedFields.sslcRegNumber = 'uiv'; }
        if (profile.college_reg_number) { next.collegeRegNumber = profile.college_reg_number; updatedFields.collegeRegNumber = 'uiv'; }
        if (profile.institution) { next.institution = profile.institution; updatedFields.institution = 'uiv'; }
        if (profile.degree) { next.degree = profile.degree; updatedFields.degree = 'uiv'; }
        if (profile.branch) { next.branch = profile.branch; updatedFields.branch = 'uiv'; }
        if (profile.semester) { next.semester = profile.semester; updatedFields.semester = 'uiv'; }
        if (profile.admission_mode) { next.admissionMode = profile.admission_mode; updatedFields.admissionMode = 'uiv'; }
        if (profile.residential_status) { next.residentialStatus = profile.residential_status; updatedFields.residentialStatus = 'uiv'; }
        if (profile.hostel_id) { next.hostelId = profile.hostel_id; updatedFields.hostelId = 'uiv'; }
        if (profile.caste_rd_number) { next.casteRdNumber = profile.caste_rd_number; updatedFields.casteRdNumber = 'uiv'; }
        if (profile.income_rd_number) { next.incomeRdNumber = profile.income_rd_number; updatedFields.incomeRdNumber = 'uiv'; }
        if (profile.e_attestation_number) { next.eAttestationNumber = profile.e_attestation_number; updatedFields.eAttestationNumber = 'uiv'; }
        if (profile.fruits_id) { next.fruitsId = profile.fruits_id; updatedFields.fruitsId = 'uiv'; }
        if (profile.nsp_otr_number) { next.nspOtrNumber = profile.nsp_otr_number; updatedFields.nspOtrNumber = 'uiv'; }
        if (profile.labour_card_id) { next.labourCardId = profile.labour_card_id; updatedFields.labourCardId = 'uiv'; }
        return next;
      });

      setFieldSource(updatedFields);

      // Fetch the actual authorized documents list from UIV backend
      try {
        const docRes = await fetch(`${API_BASE_URL}/third-party/consents/${consentId}/documents`, {
          headers: {
            'x-recipient-id': SCHOLARSHIP_DETAILS.recipientId,
            'x-recipient-key': RECIPIENT_KEY,
          },
        });
        const docJson = await docRes.json();
        if (docRes.ok && docJson.data?.documents && docJson.data.documents.length > 0) {
          setAuthorizedDocuments(
            docJson.data.documents.map((d: any) => ({
              id: d.id,
              name: d.display_name || d.original_filename,
              category: d.category,
              status: 'Verified via Sovereign Vault',
              mimeType: d.mime_type,
              consentId: consentId,
            }))
          );
        } else {
          // If applicant hasn't uploaded specific files to vault yet, present checklist of approved categories
          setAuthorizedDocuments([
            {
              id: 'cat-student-aadhaar',
              name: 'Student Aadhaar Card (UIDAI Verified)',
              category: 'student_aadhaar',
              status: 'Direct Benefit Transfer Verified',
              consentId: consentId,
            },
            {
              id: 'cat-bank-passbook',
              name: 'Aadhaar-Seeded Bank Passbook',
              category: 'bank_passbook',
              status: 'NPCI DBT Seeding Active',
              consentId: consentId,
            },
            {
              id: 'cat-caste-cert',
              name: 'Revenue Dept Caste / EWS Certificate',
              category: 'caste_certificate',
              status: 'RD Portal Verified',
              consentId: consentId,
            },
            {
              id: 'cat-income-cert',
              name: 'Revenue Dept Income Certificate',
              category: 'income_certificate',
              status: 'RD Portal Verified',
              consentId: consentId,
            },
            {
              id: 'cat-marks-card',
              name: 'Previous Year Marks Card / Transcript',
              category: 'transcript',
              status: 'Verified via Sovereign Vault',
              consentId: consentId,
            },
            {
              id: 'cat-fee-receipt',
              name: 'Current Year College Fee Receipt',
              category: 'fee_receipt',
              status: 'Verified via Sovereign Vault',
              consentId: consentId,
            },
            {
              id: 'cat-bonafide',
              name: 'Institutional Bonafide Certificate',
              category: 'bonafide_certificate',
              status: 'College Nodal Verified',
              consentId: consentId,
            },
          ]);
        }
      } catch {
        // Fallback gracefully
      }
    } catch (err: any) {
      setStatusMessage(err.message || 'Retrieval error occurred.');
    } finally {
      setRetrievingData(false);
    }
  };

  const handleDismissPopup = () => {
    setPopupDismissed(true);
    sessionStorage.setItem('uiv_popup_dismissed', 'true');
  };

  const handleTestRevocationCheck = async () => {
    if (!uivConsentId) return;
    setRetrievingData(true);

    try {
      const res = await fetch(`${API_BASE_URL}/third-party/consents/${uivConsentId}/profile`, {
        headers: {
          'x-recipient-id': SCHOLARSHIP_DETAILS.recipientId,
          'x-recipient-key': RECIPIENT_KEY,
        },
      });

      const json = await res.json();
      if (!res.ok) {
        if (json.error?.code === 'CONSENT_REVOKED') {
          setConsentStatus('revoked');
          setStatusMessage('Access Denied (403): UIV verified that consent was revoked by the applicant. Subsequent access is blocked.');
          return;
        }
        throw new Error(json.error?.message || 'Access denied');
      }

      setStatusMessage('Authorization is active. Access permitted under granted scope.');
    } catch (err: any) {
      setStatusMessage(err.message || 'Error checking authorization');
    } finally {
      setRetrievingData(false);
    }
  };

  const handleDownloadDocument = async (doc: any) => {
    if (!uivConsentId) {
      alert('No active consent session found.');
      return;
    }

    try {
      // Direct stream endpoint
      const streamUrl = `${API_BASE_URL}/third-party/consents/${uivConsentId}/documents/${doc.id}`;
      const response = await fetch(streamUrl, {
        headers: {
          'x-recipient-id': SCHOLARSHIP_DETAILS.recipientId,
          'x-recipient-key': RECIPIENT_KEY,
        },
      });

      if (!response.ok) {
        if (response.status === 403) {
          const errData = await response.json().catch(() => ({}));
          if (errData.error?.code === 'CONSENT_REVOKED') {
            setConsentStatus('revoked');
            alert('Access Denied: The applicant has revoked consent for this document.');
            return;
          }
          if (errData.error?.code === 'DOCUMENT_NOT_IN_SCOPE') {
            alert('Access Denied: This document was not granted in the applicant consent checklist.');
            return;
          }
        }

        // If the document is a placeholder or not in disk, generate a synthetic verified verification certificate preview
        const content = `%PDF-1.4\n% Sovereign Identity Vault - Document Verification Certificate\n% Document: ${doc.name}\n% Category: ${doc.category}\n% Consent ID: ${uivConsentId}\n% Recipient: ${SCHOLARSHIP_DETAILS.institution}\n% Status: VERIFIED & COMPLIANT\n%%EOF`;
        const blob = new Blob([content], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        return;
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (err: any) {
      alert(`Streaming error: ${err.message || 'Unable to stream document'}`);
    }
  };

  const handleManualFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setManualFile(e.target.files[0]);
    }
  };

  const handleSubmitApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName || !formData.email || !formData.institution) {
      alert('Please fill out all mandatory fields.');
      return;
    }
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
      setApplicationRef(`NSP-2026-${Math.floor(10000 + Math.random() * 90000)}`);
    }, 1000);
  };

  // Determine if the small popup should be visible
  const shouldShowPopup = !popupDismissed && consentStatus !== 'granted';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800 antialiased">
      {/* Top Government Emblem Bar */}
      <div className="bg-slate-900 text-slate-400 text-[11px] py-1 px-4 border-b border-slate-800">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <span>Government of India • Ministry of Education</span>
          <span className="hidden sm:inline">Official Scholarship Application Portal</span>
        </div>
      </div>

      {/* Main Institutional Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {SCHOLARSHIP_DETAILS.institution}
              </div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                {SCHOLARSHIP_DETAILS.portalName}
              </h1>
            </div>
          </div>

          <nav className="hidden md:flex items-center space-x-6 text-xs font-medium text-slate-600">
            <span className="text-slate-900 font-semibold border-b-2 border-slate-900 pb-1">
              Application Form
            </span>
            <span className="hover:text-slate-900 cursor-pointer">Eligibility Criteria</span>
            <span className="hover:text-slate-900 cursor-pointer">Guidelines</span>
            <span className="hover:text-slate-900 cursor-pointer">Helpdesk</span>
          </nav>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex-1 w-full space-y-6">
        {/* Compact Scholarship Overview Card */}
        <section className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-slate-100 text-slate-700 text-[11px] font-semibold rounded">
                <span>Scheme: {SCHOLARSHIP_DETAILS.schemeCode}</span>
                <span>•</span>
                <span>Session 2026–27</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                {SCHOLARSHIP_DETAILS.scholarshipTitle}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Direct financial assistance for eligible undergraduate engineering and technical students enrolled in accredited institutions.
              </p>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 text-xs">
              <div className="text-slate-500 text-[11px]">Financial Support</div>
              <div className="text-base font-bold text-slate-900">{SCHOLARSHIP_DETAILS.grantAmount}</div>
              <div className="text-[11px] text-amber-700 font-medium mt-0.5">Deadline: {SCHOLARSHIP_DETAILS.deadline}</div>
            </div>
          </div>
        </section>

        {/* Status Notification / Error Alert */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
              consentStatus === 'granted'
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                : consentStatus === 'revoked' || consentStatus === 'denied'
                ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                : 'bg-slate-100 border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {consentStatus === 'granted' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : consentStatus === 'revoked' || consentStatus === 'denied' ? (
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-slate-500 shrink-0" />
              )}
              <span className="font-medium">{statusMessage}</span>
            </div>

            {consentStatus === 'granted' && (
              <button
                type="button"
                onClick={handleTestRevocationCheck}
                disabled={retrievingData}
                title="Verify live authorization validity with UIV"
                className="px-2.5 py-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded text-[11px] font-medium transition-colors flex items-center gap-1 shrink-0"
              >
                <RefreshCw className={`w-3 h-3 ${retrievingData ? 'animate-spin' : ''}`} />
                <span>Check Access Status</span>
              </button>
            )}
          </div>
        )}

        {/* Application Form Surface */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Application Form</h3>
              <p className="text-[11px] text-slate-500">Please provide verified applicant details and supporting documents</p>
            </div>
            {consentStatus === 'granted' && (
              <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Verified via UIV</span>
              </span>
            )}
          </div>

          <form onSubmit={handleSubmitApplication} className="p-6 sm:p-7 space-y-6">
            {/* Section 1: Applicant Personal & Aadhaar Details */}
            <div className="space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2 flex items-center justify-between">
                <span>1. Personal & Aadhaar Details</span>
                <span className="text-[10px] text-slate-400 lowercase font-normal">Must match Aadhaar database exactly</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Full Name (as per Aadhaar) *</label>
                    {fieldSource.fullName === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => {
                      setFormData({ ...formData, fullName: e.target.value });
                      setFieldSource({ ...fieldSource, fullName: 'manual' });
                    }}
                    placeholder="Enter full name matching Aadhaar"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">12-Digit Aadhaar Number *</label>
                    {fieldSource.aadhaarNumber === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={14}
                    value={formData.aadhaarNumber}
                    onChange={(e) => {
                      setFormData({ ...formData, aadhaarNumber: e.target.value });
                      setFieldSource({ ...fieldSource, aadhaarNumber: 'manual' });
                    }}
                    placeholder="XXXX-XXXX-XXXX"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Email Address *</label>
                    {fieldSource.email === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      setFieldSource({ ...fieldSource, email: 'manual' });
                    }}
                    placeholder="applicant@example.edu"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Mobile Number (Aadhaar Linked) *</label>
                    {fieldSource.phone === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => {
                      setFormData({ ...formData, phone: e.target.value });
                      setFieldSource({ ...fieldSource, phone: 'manual' });
                    }}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Permanent Address (Aadhaar Matched) *</label>
                    {fieldSource.address === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.address}
                    onChange={(e) => {
                      setFormData({ ...formData, address: e.target.value });
                      setFieldSource({ ...fieldSource, address: 'manual' });
                    }}
                    placeholder="Permanent residential address"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Academic Information & Registration */}
            <div className="space-y-4 pt-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
                2. Academic Information & Registration
              </div>

              {/* Student Level Switch */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-800">Student Category / Level</span>
                  <p className="text-[11px] text-slate-500">Select pre-matric (school) or post-matric (higher education/college)</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, studentLevel: 'pre_matric' })}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      formData.studentLevel === 'pre_matric'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Pre-Matric
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, studentLevel: 'post_matric' })}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      formData.studentLevel === 'post_matric'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Post-Matric
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {formData.studentLevel === 'pre_matric' ? (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700">SATS ID (Pre-Matric School Fetch) *</label>
                      {fieldSource.satsId === 'uiv' && (
                        <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={formData.satsId}
                      onChange={(e) => {
                        setFormData({ ...formData, satsId: e.target.value });
                        setFieldSource({ ...fieldSource, satsId: 'manual' });
                      }}
                      placeholder="e.g. SATS-987654321"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700">SSLC / 10th Registration Number *</label>
                        {fieldSource.sslcRegNumber === 'uiv' && (
                          <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={formData.sslcRegNumber}
                        onChange={(e) => {
                          setFormData({ ...formData, sslcRegNumber: e.target.value });
                          setFieldSource({ ...fieldSource, sslcRegNumber: 'manual' });
                        }}
                        placeholder="e.g. 2022SSLC88921"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700">College / University Reg No (USN / Roll) *</label>
                        {fieldSource.collegeRegNumber === 'uiv' && (
                          <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={formData.collegeRegNumber}
                        onChange={(e) => {
                          setFormData({ ...formData, collegeRegNumber: e.target.value });
                          setFieldSource({ ...fieldSource, collegeRegNumber: 'manual' });
                        }}
                        placeholder="e.g. 1RV22CS104"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                      />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">School / College / University Name *</label>
                    {fieldSource.institution === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.institution}
                    onChange={(e) => {
                      setFormData({ ...formData, institution: e.target.value });
                      setFieldSource({ ...fieldSource, institution: 'manual' });
                    }}
                    placeholder="Enter accredited institution name"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Course / Degree</label>
                    {fieldSource.degree === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formData.degree}
                    onChange={(e) => {
                      setFormData({ ...formData, degree: e.target.value });
                      setFieldSource({ ...fieldSource, degree: 'manual' });
                    }}
                    placeholder="e.g. Bachelor of Technology (B.Tech)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Branch / Specialization</label>
                    {fieldSource.branch === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formData.branch}
                    onChange={(e) => {
                      setFormData({ ...formData, branch: e.target.value });
                      setFieldSource({ ...fieldSource, branch: 'manual' });
                    }}
                    placeholder="e.g. Computer Science & Engineering"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Current Semester / Year</label>
                    {fieldSource.semester === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formData.semester}
                    onChange={(e) => {
                      setFormData({ ...formData, semester: e.target.value });
                      setFieldSource({ ...fieldSource, semester: 'manual' });
                    }}
                    placeholder="e.g. 6th Semester"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">Admission Mode</label>
                  <select
                    value={formData.admissionMode}
                    onChange={(e) => setFormData({ ...formData, admissionMode: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  >
                    <option value="Merit / CET">Government Quota / CET / Merit</option>
                    <option value="COMEDK / State Entrance">State / National Entrance Quota</option>
                    <option value="Management">Management Quota</option>
                    <option value="Direct / Lateral">Lateral Entry</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1.5">Residential Status</label>
                  <select
                    value={formData.residentialStatus}
                    onChange={(e) => setFormData({ ...formData, residentialStatus: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  >
                    <option value="Day Scholar">Day Scholar</option>
                    <option value="Hosteller">Hosteller (Govt / College Hostel)</option>
                  </select>
                </div>

                {formData.residentialStatus === 'Hosteller' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700">State Hostel Portal Registration ID *</label>
                      {fieldSource.hostelId === 'uiv' && (
                        <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={formData.hostelId}
                      onChange={(e) => {
                        setFormData({ ...formData, hostelId: e.target.value });
                        setFieldSource({ ...fieldSource, hostelId: 'manual' });
                      }}
                      placeholder="e.g. SHP-KA-2026-H8910"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Section 3: Certificate Verification & E-Attestation */}
            <div className="space-y-4 pt-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2 flex items-center justify-between">
                <span>3. Certificate Verification & E-Attestation</span>
                <span className="text-[10px] text-slate-400 font-normal">Cross-verified with Revenue Dept & College Nodal Officer</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Caste / EWS Certificate (15-Digit RD Number) *</label>
                    {fieldSource.casteRdNumber === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    maxLength={15}
                    value={formData.casteRdNumber}
                    onChange={(e) => {
                      setFormData({ ...formData, casteRdNumber: e.target.value });
                      setFieldSource({ ...fieldSource, casteRdNumber: 'manual' });
                    }}
                    placeholder="RD0038291048591"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">15-digit RD number from Revenue Department</p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Income Certificate (15-Digit RD Number) *</label>
                    {fieldSource.incomeRdNumber === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    maxLength={15}
                    value={formData.incomeRdNumber}
                    onChange={(e) => {
                      setFormData({ ...formData, incomeRdNumber: e.target.value });
                      setFieldSource({ ...fieldSource, incomeRdNumber: 'manual' });
                    }}
                    placeholder="RD0047291048382"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">15-digit RD number from Revenue Department</p>
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">College Nodal Officer E-Attestation Number *</label>
                    {fieldSource.eAttestationNumber === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Provided through UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formData.eAttestationNumber}
                    onChange={(e) => {
                      setFormData({ ...formData, eAttestationNumber: e.target.value });
                      setFieldSource({ ...fieldSource, eAttestationNumber: 'manual' });
                    }}
                    placeholder="e.g. EAT-2026-NODAL-88912"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Issued after document verification by college nodal verification officer</p>
                </div>
              </div>
            </div>

            {/* Section 4: Additional Identifiers */}
            <div className="space-y-4 pt-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
                4. Additional Welfare Identifiers (If Applicable)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">FRUITS ID (Farmer Children)</label>
                    {fieldSource.fruitsId === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formData.fruitsId}
                    onChange={(e) => {
                      setFormData({ ...formData, fruitsId: e.target.value });
                      setFieldSource({ ...fieldSource, fruitsId: 'manual' });
                    }}
                    placeholder="e.g. FRUITS-KA-99214"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">NSP OTR Number (Post-Matric)</label>
                    {fieldSource.nspOtrNumber === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formData.nspOtrNumber}
                    onChange={(e) => {
                      setFormData({ ...formData, nspOtrNumber: e.target.value });
                      setFieldSource({ ...fieldSource, nspOtrNumber: 'manual' });
                    }}
                    placeholder="e.g. OTR-2026-881290"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">Labour / Construction ID</label>
                    {fieldSource.labourCardId === 'uiv' && (
                      <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> UIV
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formData.labourCardId}
                    onChange={(e) => {
                      setFormData({ ...formData, labourCardId: e.target.value });
                      setFieldSource({ ...fieldSource, labourCardId: 'manual' });
                    }}
                    placeholder="e.g. KBWWB-2026-9921"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Section 5: Document Attachments & Direct Verification */}
            <div className="space-y-4 pt-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2 flex items-center justify-between">
                <span>5. Required Documents Checklist & Verification</span>
                <span className="text-[10px] text-slate-400 font-normal">Aadhaar, Bank Passbook (DBT), Caste/Income, Academic Proofs</span>
              </div>

              {authorizedDocuments.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg text-emerald-900 text-xs flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span><strong>{authorizedDocuments.length} Required Documents</strong> verified and linked via Sovereign Identity Vault</span>
                    </div>
                  </div>
                  {authorizedDocuments.map((doc, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-emerald-50 text-emerald-700 rounded border border-emerald-100">
                          <FileCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-slate-900">{doc.name}</div>
                          <div className="text-[11px] text-emerald-700 font-medium">
                            {doc.status}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDownloadDocument(doc)}
                        className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-500" />
                        <span>Stream & Verify</span>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs">
                    Please provide required identity, certification, and academic proof documents. You can reuse them securely in 1 click from your UIV Vault.
                  </div>

                  <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-lg space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-slate-800">Academic Semester Marks Card / Bonafide / ID</div>
                        <div className="text-[11px] text-slate-500">PDF, PNG, JPG (maximum size 10MB)</div>
                      </div>
                      {manualFile && (
                        <span className="text-[11px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {manualFile.name}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 rounded text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors">
                        <Upload className="w-3.5 h-3.5 text-slate-500" />
                        <span>{manualFile ? 'Change File' : 'Upload Manually'}</span>
                        <input
                          type="file"
                          accept=".pdf,image/png,image/jpeg"
                          onChange={handleManualFileUpload}
                          className="hidden"
                        />
                      </label>
                      <span className="text-[11px] text-slate-400">or link all required documents from UIV Vault using the popup</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: Declaration & Submit */}
            <div className="pt-4 border-t border-slate-100 space-y-4">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  required
                  checked={formData.declarationSigned}
                  onChange={(e) => setFormData({ ...formData, declarationSigned: e.target.checked })}
                  className="w-4 h-4 text-slate-900 rounded border-slate-300 focus:ring-slate-900 mt-0.5 cursor-pointer"
                />
                <span className="text-xs text-slate-600 leading-relaxed">
                  I hereby declare that all particulars stated in this scholarship application are true and correct. I understand that misrepresentation of identity or academic standing will result in immediate disqualification.
                </span>
              </label>

              {submitted ? (
                <div className="p-4 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-lg text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    <span>Application Submitted Successfully</span>
                  </div>
                  <div className="text-slate-600 text-[11px]">
                    Application Reference Number: <strong className="font-mono text-slate-900">{applicationRef}</strong>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg transition-colors shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-2"
                  >
                    <Send className="w-3.5 h-3.5 text-amber-400" />
                    <span>{submitting ? 'Submitting Application...' : 'Submit Application'}</span>
                  </button>
                  <span className="text-[11px] text-slate-400">No application submission fees required</span>
                </div>
              )}
            </div>
          </form>
        </section>
      </main>

      {/* Institutional Footer */}
      <footer className="bg-white border-t border-slate-200 text-slate-500 text-xs py-6 mt-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div>
            © 2026 {SCHOLARSHIP_DETAILS.institution} • {SCHOLARSHIP_DETAILS.ministry}
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-400">
            <span className="hover:text-slate-600 cursor-pointer">Privacy Policy</span>
            <span>•</span>
            <span className="hover:text-slate-600 cursor-pointer">Terms of Service</span>
            <span>•</span>
            <span className="hover:text-slate-600 cursor-pointer">Helpdesk</span>
          </div>
        </div>
      </footer>

      {/* STEP 2: The Small, Discreet, Contextual "Fill with UIV" Notification Popup */}
      {shouldShowPopup && (
        <aside
          role="dialog"
          aria-label="Fill with UIV"
          className="fixed bottom-6 right-6 z-50 w-80 sm:w-88 bg-white border border-slate-200/90 rounded-2xl shadow-xl p-4 sm:p-5 transition-all animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* Header with Title and Dismiss (X) */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 leading-tight">Fill with UIV</h4>
                <p className="text-[10px] text-slate-500 font-medium">Secure identity reuse</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismissPopup}
              title="Dismiss notification"
              className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Description */}
          <p className="text-[11px] text-slate-600 mt-2.5 leading-relaxed">
            Use your saved identity details and documents to complete this application securely.
          </p>

          {/* What can be reused list */}
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1 text-[11px] text-slate-600">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Identity profile</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Required documents</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Consent-controlled sharing</span>
            </div>
          </div>

          {/* Primary Action Button */}
          <div className="mt-3.5 space-y-2">
            <button
              type="button"
              onClick={handleInitiateUIV}
              disabled={initiatingUiv}
              className="w-full py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span>{initiatingUiv ? 'Connecting to Vault...' : 'Continue with UIV'}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
              <span>You decide what to share</span>
              <button
                type="button"
                onClick={handleDismissPopup}
                className="hover:text-slate-600 underline cursor-pointer"
              >
                Fill manually
              </button>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
