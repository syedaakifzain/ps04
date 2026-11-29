import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { userRepository } from '../repositories/userRepository';
import { profileRepository } from '../repositories/profileRepository';
import { config } from '../config';
import { AuthenticatedUser } from '../types';
import { HttpError } from '../utils/httpErrors';

// Dummy hash for constant-time comparison when email is not found
const DUMMY_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export class AuthService {
  public async register(email: string, password: string, fullName: string): Promise<{ token: string; user: AuthenticatedUser }> {
    const normalizedEmail = email.trim().toLowerCase();

    const existing = userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new HttpError(400, 'EMAIL_ALREADY_EXISTS', 'An account with this email address already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);
    const userId = uuidv4();

    const userAccount = userRepository.create({
      id: userId,
      email: normalizedEmail,
      password_hash,
      created_at: new Date().toISOString(),
    });

    // Initialize corresponding profile
    profileRepository.upsert({
      id: userId,
      full_name: fullName.trim(),
      email: normalizedEmail,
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

    const user: AuthenticatedUser = {
      id: userAccount.id,
      email: userAccount.email,
    };

    // Phase 2.2: Shorten token life to 8h, pin HS256 algorithm, add issuer/audience
    const token = jwt.sign(user, config.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: '8h',
      issuer: 'unified-identity-vault',
      audience: 'uiv-client',
    });

    return { token, user };
  }

  public async login(email: string, password: string): Promise<{ token: string; user: AuthenticatedUser }> {
    const normalizedEmail = email.trim().toLowerCase();
    const userAccount = userRepository.findByEmail(normalizedEmail);

    if (!userAccount) {
      // Phase 2.2: Constant-time execution against dummy hash to prevent email enumeration timing attacks
      await bcrypt.compare(password, DUMMY_HASH);
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const match = await bcrypt.compare(password, userAccount.password_hash);
    if (!match) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const user: AuthenticatedUser = {
      id: userAccount.id,
      email: userAccount.email,
    };

    const token = jwt.sign(user, config.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: '8h',
      issuer: 'unified-identity-vault',
      audience: 'uiv-client',
    });

    return { token, user };
  }

  public async me(userId: string): Promise<AuthenticatedUser> {
    const userAccount = userRepository.findById(userId);
    if (!userAccount) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User record not found');
    }
    return {
      id: userAccount.id,
      email: userAccount.email,
    };
  }
}

export const authService = new AuthService();
