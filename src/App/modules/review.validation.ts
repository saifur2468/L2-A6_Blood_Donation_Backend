import { z } from 'zod';

const createReviewZodSchema = z.object({
  body: z.object({
    title: z.string({ required_error: 'Title is required' }).min(2).max(120),
    comment: z.string({ required_error: 'Comment is required' }).min(5).max(1000),
    name: z.string().min(2).max(100).optional(),
    role: z.string().min(2).max(50).optional(),
    avatar: z.string().url().optional().or(z.literal('')),
  }),
});

export const ReviewValidation = {
  createReviewZodSchema,
};