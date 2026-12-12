import { Request, Response } from 'express';
import catchAsync from '../../utils/catchAsync.js';
import sendResponse from '../../utils/sendresponse.js'; 
import { BloodRequestService } from './bloodRequest.service.js';



const createBloodRequest = catchAsync(async (req: Request, res: Response) => {
  const patientId = req.user.id;
  const result = await BloodRequestService.createBloodRequestInDB(patientId, req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: 'Blood request created successfully!',
    data: result,
  });
});

const getMyRequests = catchAsync(async (req: Request, res: Response) => {
  const patientId = req.user.id;
  const result = await BloodRequestService.getMyRequestsFromDB(patientId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'My blood requests retrieved successfully!',
    data: result,
  });
});

const updateMyRequest = catchAsync(async (req: Request, res: Response) => {
  const patientId = req.user.id;
  const { id } = req.params;
  const result = await BloodRequestService.updateMyRequestInDB(patientId, id, req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Blood request updated successfully!',
    data: result,
  });
});

const deleteMyRequest = catchAsync(async (req: Request, res: Response) => {
  const patientId = req.user.id;
  const { id } = req.params;
  const result = await BloodRequestService.deleteMyRequestInDB(patientId, id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Blood request deleted successfully!',
    data: result,
  });
});



const getAllPendingRequests = catchAsync(async (req: Request, res: Response) => {
  const result = await BloodRequestService.getAllPendingRequestsFromDB();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Pending blood requests retrieved successfully!',
    data: result,
  });
});

const acceptBloodRequest = catchAsync(async (req: Request, res: Response) => {
  const donorId = req.user.id;
  const { id: requestId } = req.params;

  const result = await BloodRequestService.acceptBloodRequestInDB(requestId, donorId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Blood request accepted successfully!',
    data: result,
  });
});

// [NEW] অ্যাক্টিভ ডোনারদের লিস্ট আনার কন্ট্রোলার
const getActiveDonorsForRequest = catchAsync(async (req: Request, res: Response) => {
  const { bloodGroup, location } = req.query; // প্রয়োজনে requestId বা district/upazila অনুযায়ী ফিল্টার করতে পারো

  const result = await BloodRequestService.getActiveDonorsForRequestFromDB({
    bloodGroup: bloodGroup as string | undefined,
    location: location as string | undefined,
  });

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Active donors retrieved successfully!',
    data: result,
  });
});

// [NEW] ডোনারদের ডাইনামিক ইমেইল পাঠানোর কন্ট্রোলার
const sendDynamicEmailToDonors = catchAsync(async (req: Request, res: Response) => {
  const senderId = req.user.id;
  const result = await BloodRequestService.sendDynamicEmailToDonorsInDB(senderId, req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: 'Dynamic email sent to active donors successfully!',
    data: result,
  });
});




export const BloodRequestController = {
  createBloodRequest,
  getMyRequests,
  updateMyRequest,
  deleteMyRequest,
  getAllPendingRequests,
  acceptBloodRequest, 
  getActiveDonorsForRequest,
  sendDynamicEmailToDonors,
};






































