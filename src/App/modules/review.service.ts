import { PrismaClient } from '../../../../prisma/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = String(process.env.DATABASE_URL || '');
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=200&auto=format&fit=crop';

type CreateReviewPayload = {
  title: string;
  comment: string;
  name?: string;
  role?: string;
  avatar?: string;
};

const createReviewInDB = async (userId: string | undefined, payload: CreateReviewPayload) => {
  let reviewerName = payload.name?.trim();
  let reviewerRole = (payload.role || 'PATIENT').trim().toUpperCase();

  if (userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { fullName: true, role: true },
    });

    if (user) {
      if (!reviewerName) {
        reviewerName = user.fullName;
      }
      if (!payload.role && user.role) {
        reviewerRole = String(user.role).toUpperCase();
      }
    }
  }

  const result = await prisma.review.create({
    data: {
      userId: userId || null,
      title: payload.title.trim(),
      comment: payload.comment.trim(),
      name: reviewerName || 'Anonymous Patient',
      role: reviewerRole,
      avatar: payload.avatar && payload.avatar.trim() !== '' ? payload.avatar.trim() : DEFAULT_AVATAR,
    },
  });

  return result;
};

const getAllReviewsFromDB = async () => {
  const result = await prisma.review.findMany({
    where: {
      isDeleted: false,
      isApproved: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return result;
};

export const ReviewService = {
  createReviewInDB,
  getAllReviewsFromDB,
};