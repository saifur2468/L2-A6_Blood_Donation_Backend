import { Request, Response } from 'express';
import catchAsync from '../../../utils/catchAsync.js';
import sendResponse from '../../../utils/sendresponse.js';
import { ReviewService } from './review.service.js';

const createReview = catchAsync(async (req: Request, res: Response) => {
  const userId = (req as any).user?.id || (req as any).user?.userId;
  const result = await ReviewService.createReviewInDB(userId, req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Review submitted successfully!',
    data: result,
  });
});

const getAllReviews = catchAsync(async (_req: Request, res: Response) => {
  const result = await ReviewService.getAllReviewsFromDB();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Reviews retrieved successfully!',
    data: result,
  });
});

export const ReviewController = {
  createReview,
  getAllReviews,
};