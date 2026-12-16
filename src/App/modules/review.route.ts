import express from 'express';
import validateRequest from '../modules/auth/auth.validation.js';
import { ReviewValidation } from './review.validation.js';
import { ReviewController } from './review.controller.js';

import auth from '../modules/auth/auth.js';

const router = express.Router();

// GET -> হোম পেজে সবাই দেখতে পারবে (Public)
router.get('/', ReviewController.getAllReviews);

// POST -> শুধু লগইন করা Patient (বা Donor) ড্যাশবোর্ড থেকে সাবমিট করতে পারবে
router.post(
  '/',
  auth('PATIENT'), // অথবা auth('PATIENT', 'DONOR')
  validateRequest(ReviewValidation.createReviewZodSchema),
  ReviewController.createReview
);

export const ReviewRoutes = router;