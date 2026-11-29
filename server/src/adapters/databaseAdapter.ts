import fs from 'fs';
import path from 'path';
import { config } from '../config';
import {
  UserProfile,
  VaultDocument,
  DemoApplication,
  ApplicationRequirement,
  ConsentRequest,
  ConsentRecord,
  AccessLogEntry,
} from '@unified-vault/shared';

export interface UserAccount {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface ConsentRequestFieldRecord {
  id: string;
  request_id: string;
  field_key: string;
}

export interface ConsentRequestDocumentRecord {
  id: string;
  request_id: string;
  document_category: string;
}

export interface ConsentFieldRecord {
  id: string;
  consent_id: string;
  field_key: string;
}

export interface ConsentDocumentRecord {
  id: string;
  consent_id: string;
  document_id: string;
}

export interface DatabaseState {
  users: UserAccount[];
  profiles: UserProfile[];
  documents: VaultDocument[];
  applications: DemoApplication[];
  application_requirements: ApplicationRequirement[];
  consent_requests: ConsentRequest[];
  consent_request_fields: ConsentRequestFieldRecord[];
  consent_request_documents: ConsentRequestDocumentRecord[];
  consents: ConsentRecord[];
  consent_fields: ConsentFieldRecord[];
  consent_documents: ConsentDocumentRecord[];
  access_logs: AccessLogEntry[];
}

export class DatabaseAdapter {
  private dbPath: string;
  private state: DatabaseState;
  private saveTimeout: NodeJS.Timeout | null = null;

  constructor() {
    // Determine data directory from central config (server package root or DATA_DIR)
    const dataDir = config.dataDir;
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    this.dbPath = path.join(dataDir, 'db.json');
    this.state = this.loadState();
    this.seedDefaultData();

    // Flush any pending saves on exit
    process.on('beforeExit', () => {
      this.flushSync();
    });
  }

  private loadState(): DatabaseState {
    const defaultState: DatabaseState = {
      users: [],
      profiles: [],
      documents: [],
      applications: [],
      application_requirements: [],
      consent_requests: [],
      consent_request_fields: [],
      consent_request_documents: [],
      consents: [],
      consent_fields: [],
      consent_documents: [],
      access_logs: [],
    };

    if (fs.existsSync(this.dbPath)) {
      try {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw);

        // Phase 2.5: Validate loaded shape and ensure all collections exist
        const loaded: DatabaseState = {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
          documents: Array.isArray(parsed.documents) ? parsed.documents : [],
          applications: Array.isArray(parsed.applications) ? parsed.applications : [],
          application_requirements: Array.isArray(parsed.application_requirements) ? parsed.application_requirements : [],
          consent_requests: Array.isArray(parsed.consent_requests) ? parsed.consent_requests : [],
          consent_request_fields: Array.isArray(parsed.consent_request_fields) ? parsed.consent_request_fields : [],
          consent_request_documents: Array.isArray(parsed.consent_request_documents) ? parsed.consent_request_documents : [],
          consents: Array.isArray(parsed.consents) ? parsed.consents : [],
          consent_fields: Array.isArray(parsed.consent_fields) ? parsed.consent_fields : [],
          consent_documents: Array.isArray(parsed.consent_documents) ? parsed.consent_documents : [],
          access_logs: Array.isArray(parsed.access_logs) ? parsed.access_logs : [],
        };

        return loaded;
      } catch (e) {
        // Phase 2.5: Do not overwrite corrupt db.json
        const timestamp = Date.now();
        const backupPath = `${this.dbPath}.corrupt-${timestamp}`;
        try {
          fs.copyFileSync(this.dbPath, backupPath);
          console.error(`[DB CORRUPTION]: Existing database was corrupted. Copied to ${backupPath}`);
        } catch {
          // ignore copy error
        }

        if (process.env.RESET_ON_CORRUPT !== 'true') {
          throw new Error(`[FATAL DB ERROR]: Corrupt db.json detected. Backed up to ${backupPath}. Set RESET_ON_CORRUPT=true to overwrite.`);
        }
      }
    }
    return defaultState;
  }

  public saveState(): void {
    // Phase 2.5: Debounce writes (100ms) with atomic temp rename pattern
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }
    this.saveTimeout = setTimeout(() => {
      this.flushSync();
    }, 100);
  }

  public flushSync(): void {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
      this.saveTimeout = null;
    }
    try {
      const tempPath = `${this.dbPath}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tempPath, this.dbPath);
    } catch (err) {
      console.error('[DB WRITE ERROR]: Failed to persist database state', err);
    }
  }

  public getState(): DatabaseState {
    return this.state;
  }

  private seedDefaultData(): void {
    if (this.state.users.length === 0) {
      this.state.users.push({
        id: 'u1111111-1111-1111-1111-111111111111',
        email: 'aarav.sharma@example.edu',
        password_hash: '$2a$10$0HsDpoSsFRFcLiBGhQBNeeJX7BpDCJlFeko6jOIMfbf49GUdtz.YK', // DemoUser2026!
        created_at: new Date().toISOString(),
      });
    }

    if (this.state.profiles.length === 0) {
      this.state.profiles.push({
        id: 'u1111111-1111-1111-1111-111111111111',
        full_name: 'Aarav Sharma',
        email: 'aarav.sharma@example.edu',
        phone: '+91 98765 43210',
        date_of_birth: '2003-08-15',
        address_line: '42, Indiranagar 100ft Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postal_code: '560038',
        institution: 'State Institute of Engineering & Technology',
        degree: 'Bachelor of Technology (B.Tech)',
        branch: 'Computer Science & Engineering',
        semester: '6th Semester',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    if (this.state.applications.length === 0) {
      const scholarshipApp: DemoApplication = {
        id: 'a1111111-1111-1111-1111-111111111111',
        slug: 'state-merit-scholarship',
        name: 'State Higher Education Merit Scholarship 2026',
        description: 'Financial grant for meritorious students pursuing technical and professional undergraduate degrees.',
        recipient_label: 'Department of Higher Education',
        purpose: 'Eligibility evaluation, merit ranking verification, and financial assistance disbursement.',
        enabled: true,
        created_at: new Date().toISOString(),
      };

      const internshipApp: DemoApplication = {
        id: 'b2222222-2222-2222-2222-222222222222',
        slug: 'fintech-swe-internship',
        name: 'Apex FinTech Software Engineering Internship 2026',
        description: 'Summer engineering internship program focusing on high-frequency trading and secure distributed ledgers.',
        recipient_label: 'Apex Financial Technologies Global',
        purpose: 'Candidate screening, interview scheduling, and academic background verification.',
        enabled: true,
        created_at: new Date().toISOString(),
      };

      this.state.applications = [scholarshipApp, internshipApp];

      this.state.application_requirements = [
        // Scholarship profile requirements
        { id: 'req-s-1', application_id: scholarshipApp.id, requirement_type: 'profile_field', requirement_key: 'full_name', required: true },
        { id: 'req-s-2', application_id: scholarshipApp.id, requirement_type: 'profile_field', requirement_key: 'email', required: true },
        { id: 'req-s-3', application_id: scholarshipApp.id, requirement_type: 'profile_field', requirement_key: 'phone', required: true },
        { id: 'req-s-4', application_id: scholarshipApp.id, requirement_type: 'profile_field', requirement_key: 'institution', required: true },
        { id: 'req-s-5', application_id: scholarshipApp.id, requirement_type: 'profile_field', requirement_key: 'degree', required: true },
        { id: 'req-s-6', application_id: scholarshipApp.id, requirement_type: 'profile_field', requirement_key: 'branch', required: true },
        { id: 'req-s-7', application_id: scholarshipApp.id, requirement_type: 'profile_field', requirement_key: 'semester', required: true },
        // Scholarship document requirements
        { id: 'req-s-8', application_id: scholarshipApp.id, requirement_type: 'document_category', requirement_key: 'transcript', required: true },
        { id: 'req-s-9', application_id: scholarshipApp.id, requirement_type: 'document_category', requirement_key: 'income_certificate', required: true },
        { id: 'req-s-10', application_id: scholarshipApp.id, requirement_type: 'document_category', requirement_key: 'student_id', required: false },

        // Internship profile requirements
        { id: 'req-i-1', application_id: internshipApp.id, requirement_type: 'profile_field', requirement_key: 'full_name', required: true },
        { id: 'req-i-2', application_id: internshipApp.id, requirement_type: 'profile_field', requirement_key: 'email', required: true },
        { id: 'req-i-3', application_id: internshipApp.id, requirement_type: 'profile_field', requirement_key: 'phone', required: true },
        { id: 'req-i-4', application_id: internshipApp.id, requirement_type: 'profile_field', requirement_key: 'institution', required: true },
        { id: 'req-i-5', application_id: internshipApp.id, requirement_type: 'profile_field', requirement_key: 'degree', required: true },
        { id: 'req-i-6', application_id: internshipApp.id, requirement_type: 'profile_field', requirement_key: 'branch', required: true },
        // Internship document requirements
        { id: 'req-i-7', application_id: internshipApp.id, requirement_type: 'document_category', requirement_key: 'resume', required: true },
        { id: 'req-i-8', application_id: internshipApp.id, requirement_type: 'document_category', requirement_key: 'transcript', required: true },
      ];

      this.saveState();
    }
  }
}

export const dbAdapter = new DatabaseAdapter();
