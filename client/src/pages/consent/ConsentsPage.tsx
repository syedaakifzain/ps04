import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/apiClient';
import { ConsentRecord, VaultDocument, PROFILE_FIELD_LABELS } from '@unified-vault/shared';
import {
  KeyRound,
  ShieldCheck,
  Building2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Clock,
  Ban,
  ArrowRight,
  ExternalLink,
  SlidersHorizontal,
  X,
  FileText,
  FileCheck2,
} from 'lucide-react';

export const ConsentsPage: React.FC = () => {
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal state for granular checklist revocation
  const [activeModalConsent, setActiveModalConsent] = useState<ConsentRecord | null>(null);
  const [selectedFieldsToRevoke, setSelectedFieldsToRevoke] = useState<Set<string>>(new Set());
  const [selectedDocsToRevoke, setSelectedDocsToRevoke] = useState<Set<string>>(new Set());

  const fetchConsentsAndDocs = async () => {
    try {
      const [consentsRes, docsRes] = await Promise.all([
        api.listConsents(),
        api.listDocuments(),
      ]);
      setConsents(consentsRes.consents);
      setDocuments(docsRes.documents);
    } catch (err: any) {
      setErrorMsg('Failed to load consents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConsentsAndDocs();
  }, []);

  const openRevokeModal = (consent: ConsentRecord) => {
    setActiveModalConsent(consent);
    // Pre-check all currently granted items by default for convenience,
    // so user can uncheck what to keep or select specific items to revoke
    setSelectedFieldsToRevoke(new Set(consent.granted_fields));
    setSelectedDocsToRevoke(new Set(consent.granted_document_ids));
    setErrorMsg(null);
  };

  const closeRevokeModal = () => {
    setActiveModalConsent(null);
    setSelectedFieldsToRevoke(new Set());
    setSelectedDocsToRevoke(new Set());
  };

  const toggleFieldToRevoke = (field: string) => {
    setSelectedFieldsToRevoke((prev) => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
  };

  const toggleDocToRevoke = (docId: string) => {
    setSelectedDocsToRevoke((prev) => {
      const next = new Set(prev);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return next;
    });
  };

  const handleConfirmGranularRevoke = async () => {
    if (!activeModalConsent) return;

    const fieldsArr = Array.from(selectedFieldsToRevoke);
    const docsArr = Array.from(selectedDocsToRevoke);

    if (fieldsArr.length === 0 && docsArr.length === 0) {
      setErrorMsg('Please select at least one item from the checklist to revoke.');
      return;
    }

    setRevokingId(activeModalConsent.id);
    setErrorMsg(null);
    setSuccessMsg(null);

    const isRevokingAll =
      fieldsArr.length === activeModalConsent.granted_fields.length &&
      docsArr.length === activeModalConsent.granted_document_ids.length;

    try {
      if (isRevokingAll) {
        await api.revokeConsent(activeModalConsent.id);
        setSuccessMsg(
          `All permissions for '${activeModalConsent.application?.recipient_label || activeModalConsent.recipient_id}' were completely revoked.`
        );
      } else {
        await api.revokeConsent(activeModalConsent.id, {
          revokeFields: fieldsArr,
          revokeDocumentIds: docsArr,
        });
        setSuccessMsg(
          `Revoked ${fieldsArr.length} attributes and ${docsArr.length} documents. Remaining permissions remain active.`
        );
      }
      closeRevokeModal();
      await fetchConsentsAndDocs();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to revoke permissions');
    } finally {
      setRevokingId(null);
    }
  };

  const getDocDisplayName = (docId: string) => {
    const match = documents.find((d) => d.id === docId);
    return match ? `${match.display_name} (${match.category})` : `Document (${docId.slice(0, 8)}...)`;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 font-semibold text-xs uppercase tracking-wider mb-1">
            <KeyRound className="w-4 h-4" />
            <span>Active & Historic Permissions</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Sharing & Consent Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit which external parties have access to your data. Revoking access takes effect immediately on the API.
          </p>
        </div>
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

      {loading ? (
        <div className="flex items-center justify-center min-h-[250px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
        </div>
      ) : consents.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <KeyRound className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">No Consent Grants Issued Yet</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            When a third-party organization requests verification data and you approve it, active permissions appear here.
          </p>
          <div className="mt-5">
            <Link
              to="/app/applications"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition-colors"
            >
              <span>Browse Opportunity Catalogue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {consents.map((c) => {
            const isActive = c.status === 'active';
            const isRevoked = c.status === 'revoked';
            const isExpired = c.status === 'expired';

            return (
              <div
                key={c.id}
                className={`bg-white border rounded-2xl p-5 shadow-sm transition-all ${
                  isActive ? 'border-emerald-200' : 'border-slate-200 opacity-90'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2.5 rounded-xl ${
                        isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">
                          {c.application?.recipient_label || c.recipient_id}
                        </h3>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : isRevoked
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Application: {c.application?.name || 'General Opportunity'}
                      </div>
                    </div>
                  </div>

                  {isActive && (
                    <button
                      onClick={() => openRevokeModal(c)}
                      disabled={revokingId === c.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50 shrink-0"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{revokingId === c.id ? 'Processing...' : 'Revoke Permissions'}</span>
                    </button>
                  )}
                </div>

                <div className="mt-3 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Purpose:</span> {c.purpose}
                </div>

                {/* Scopes */}
                <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      Granted Attributes ({c.granted_fields.length}):
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {c.granted_fields.map((f) => (
                        <span key={f} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-medium">
                          {f.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      Granted Documents ({c.granted_document_ids.length}):
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {c.granted_document_ids.length === 0 ? (
                        <span className="text-[11px] text-slate-400">None</span>
                      ) : (
                        c.granted_document_ids.map((docId) => (
                          <span key={docId} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-medium">
                            Doc ID: {docId.slice(0, 8)}...
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Timestamps */}
                <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between text-[11px] text-slate-400 gap-2">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Granted: {new Date(c.granted_at).toLocaleString()}
                  </span>
                  {c.expires_at && (
                    <span className="text-amber-600">
                      Expires: {new Date(c.expires_at).toLocaleString()}
                    </span>
                  )}
                  {c.revoked_at && (
                    <span className="text-rose-600">
                      Revoked: {new Date(c.revoked_at).toLocaleString()}
                    </span>
                  )}
                  <span className="font-mono text-[10px] text-slate-400">
                    Consent ID: {c.id}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Checklist Revocation Modal */}
      {activeModalConsent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Manage & Revoke Permissions</h3>
                  <p className="text-xs text-slate-500">
                    Recipient: {activeModalConsent.application?.recipient_label || activeModalConsent.recipient_id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeRevokeModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Check the items you want to <strong>revoke</strong> from this organization. Selected attributes and documents will be immediately stripped from their authorization.
            </p>

            {/* Checklist: Profile Attributes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>Profile Attributes ({activeModalConsent.granted_fields.length})</span>
                </label>
                <div className="text-[11px] space-x-2">
                  <button
                    type="button"
                    onClick={() => setSelectedFieldsToRevoke(new Set(activeModalConsent.granted_fields))}
                    className="text-rose-600 hover:underline font-medium"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedFieldsToRevoke(new Set())}
                    className="text-slate-500 hover:underline font-medium"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {activeModalConsent.granted_fields.length === 0 ? (
                <div className="p-3 bg-slate-50 text-slate-400 text-xs rounded-xl">No profile attributes granted.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                  {activeModalConsent.granted_fields.map((field) => {
                    const isChecked = selectedFieldsToRevoke.has(field);
                    const label = PROFILE_FIELD_LABELS[field] || field.replace(/_/g, ' ');
                    return (
                      <label
                        key={field}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-rose-50/70 border-rose-300 text-rose-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleFieldToRevoke(field)}
                          className="w-4 h-4 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                        />
                        <span className="truncate">{label}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Checklist: Documents */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Vault Documents ({activeModalConsent.granted_document_ids.length})</span>
                </label>
                <div className="text-[11px] space-x-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDocsToRevoke(new Set(activeModalConsent.granted_document_ids))}
                    className="text-rose-600 hover:underline font-medium"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedDocsToRevoke(new Set())}
                    className="text-slate-500 hover:underline font-medium"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {activeModalConsent.granted_document_ids.length === 0 ? (
                <div className="p-3 bg-slate-50 text-slate-400 text-xs rounded-xl">No documents granted.</div>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto p-1">
                  {activeModalConsent.granted_document_ids.map((docId) => {
                    const isChecked = selectedDocsToRevoke.has(docId);
                    return (
                      <label
                        key={docId}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                          isChecked
                            ? 'bg-rose-50/70 border-rose-300 text-rose-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleDocToRevoke(docId)}
                          className="w-4 h-4 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                        />
                        <span className="truncate">{getDocDisplayName(docId)}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500">
                Revoking {selectedFieldsToRevoke.size} attributes & {selectedDocsToRevoke.size} documents
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeRevokeModal}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmGranularRevoke}
                  disabled={revokingId === activeModalConsent.id || (selectedFieldsToRevoke.size === 0 && selectedDocsToRevoke.size === 0)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>
                    {revokingId === activeModalConsent.id
                      ? 'Revoking...'
                      : selectedFieldsToRevoke.size === activeModalConsent.granted_fields.length &&
                        selectedDocsToRevoke.size === activeModalConsent.granted_document_ids.length
                      ? 'Revoke All Access'
                      : 'Revoke Selected Scopes'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
