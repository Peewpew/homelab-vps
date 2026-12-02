import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getPortfolioProfileRecord } from '../db/portfolio.ts';
import { getOrCreateUser } from '../db/users.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

export function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice('Bearer '.length).trim();
}

export async function isAuthorizedOwner(user: DecodedIdToken): Promise<boolean> {
  const configuredOwnerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (configuredOwnerEmail) {
    return (user.email ?? '').trim().toLowerCase() === configuredOwnerEmail;
  }

  const existing = await getPortfolioProfileRecord();
  if (!existing.ownerUid) {
    return true;
  }
  return existing.ownerUid === user.uid;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing bearer token.' });
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    await getOrCreateUser(decodedToken.uid, decodedToken.email || '');
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session token.' });
  }
};

export const requireOwner = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized: Authentication required.' });
    return;
  }

  try {
    const allowed = await isAuthorizedOwner(req.user);
    if (!allowed) {
      res.status(403).json({ error: 'Forbidden: Owner permissions are required.' });
      return;
    }
    next();
  } catch (error) {
    console.error('Owner authorization check failed:', error);
    res.status(500).json({ error: 'Unable to verify owner authorization.' });
  }
};
