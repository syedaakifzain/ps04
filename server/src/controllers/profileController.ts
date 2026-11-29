import { Response, NextFunction } from 'express';
import { profileService } from '../services/profileService';
import { AuthenticatedRequest } from '../types';
import { ProfileUpdateSchema } from '../schemas/validationSchemas';
import { HttpError } from '../utils/httpErrors';

export class ProfileController {
  public getProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const profile = profileService.getProfile(req.user!.id);
      res.status(200).json({
        data: { profile },
      });
    } catch (err) {
      next(err);
    }
  }

  public updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parseResult = ProfileUpdateSchema.safeParse(req.body);
      if (!parseResult.success) {
        const issues = parseResult.error.issues;
        const firstError = issues[0];
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          `${firstError.path.join('.')}: ${firstError.message}`,
          parseResult.error.format()
        );
      }

      const profile = profileService.updateProfile(req.user!.id, parseResult.data as any);
      res.status(200).json({
        data: { profile },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const profileController = new ProfileController();
