// import { PrismaClient } from '../../../../prisma/generated/prisma/client.js';
// import { PrismaPg } from '@prisma/adapter-pg';
// import pg from 'pg';
// import dotenv from 'dotenv';

// dotenv.config();

// const connectionString = String(process.env.DATABASE_URL || '');
// const pool = new pg.Pool({ connectionString });
// const adapter = new PrismaPg(pool);
// const prisma = new PrismaClient({ adapter });


// const createBloodRequestInDB = async (patientId: string, payload: any) => {
//   const result = await prisma.bloodRequest.create({
//     data: {
//       patientId,
//       bloodGroup: payload.bloodGroup,
//       bagsNeeded: payload.bagsNeeded,
//       hospitalName: payload.hospitalName,
//       hospitalAddress: payload.hospitalAddress,
//       city: payload.city,
//       urgency: payload.urgency,
//       neededBy: new Date(payload.neededBy),
//       contactNumber: payload.contactNumber,
//     },
//   });
//   return result;
// };


// const getMyRequestsFromDB = async (patientId: string) => {
//   const result = await prisma.bloodRequest.findMany({
//     where: {
//       patientId,
//       isDeleted: false,
//     },
//     include: {
//       donations: {
//         include: {
//           donor: {
//             select: {
//               id: true,
//               fullName: true,
//               phoneNumber: true,
//               email: true,
//             },
//           },
//         },
//       },
//     },
//     orderBy: {
//       createdAt: 'desc',
//     },
//   });
//   return result;
// };


// const updateMyRequestInDB = async (patientId: string, requestId: string, payload: any) => {
//   const isExist = await prisma.bloodRequest.findFirst({
//     where: { id: requestId, patientId, isDeleted: false },
//   });

//   if (!isExist) {
//     throw new Error('Blood request not found or unauthorized!');
//   }

//   if (payload.neededBy) {
//     payload.neededBy = new Date(payload.neededBy);
//   }

//   const result = await prisma.bloodRequest.update({
//     where: { id: requestId },
//     data: payload,
//   });
//   return result;
// };


// const deleteMyRequestInDB = async (patientId: string, requestId: string) => {
//   const isExist = await prisma.bloodRequest.findFirst({
//     where: { id: requestId, patientId, isDeleted: false },
//   });

//   if (!isExist) {
//     throw new Error('Blood request not found or unauthorized!');
//   }

//   const result = await prisma.bloodRequest.update({
//     where: { id: requestId },
//     data: { isDeleted: true },
//   });
//   return result;
// };



// const getAllPendingRequestsFromDB = async () => {
//   const result = await prisma.bloodRequest.findMany({
//     where: {
//       status: 'PENDING',
//       isDeleted: false,
//     },
//     include: {
//       patient: {
//         select: {
//           id: true,
//           fullName: true,
//           phoneNumber: true,
//           email: true,
//         },
//       },
//     },
//     orderBy: {
//       createdAt: 'desc',
//     },
//   });
//   return result;
// };


// const acceptBloodRequestInDB = async (requestId: string, donorId: string) => {
//   const request = await prisma.bloodRequest.findUnique({
//     where: { id: requestId, isDeleted: false },
//   });

//   if (!request) {
//     throw new Error('Blood request not found!');
//   }

//   if (request.status !== 'PENDING') {
//     throw new Error('This blood request is no longer pending!');
//   }


//   const result = await prisma.$transaction(async (tx) => {
//     const updatedRequest = await tx.bloodRequest.update({
//       where: { id: requestId },
//       data: { status: 'IN_PROGRESS' },
//     });

//     const donation = await tx.donationRecord.create({
//       data: {
//         requestId: requestId,
//         donorId: donorId,
//         paymentStatus: 'PENDING',
//       },
//     });

//     return { updatedRequest, donation };
//   });

//   return result;
// };

// export const BloodRequestService = {
//   createBloodRequestInDB,
//   getMyRequestsFromDB,
//   updateMyRequestInDB,
//   deleteMyRequestInDB,
//   getAllPendingRequestsFromDB,
//   acceptBloodRequestInDB,
// };















































import { PrismaClient, BloodGroup } from '../../../../prisma/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

dotenv.config();

const connectionString = String(process.env.DATABASE_URL || '');
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const DONATION_COOLDOWN_DAYS = 120; // ৪ মাস (১২০ দিন)

// ডোনারের শেষ রক্তদানের তারিখ থেকে ৪ মাস পূর্ণ হয়েছে কি না চেক করার হেল্পার
const checkDonorEligibility = (lastDonatedAt?: Date | string | null) => {
  if (!lastDonatedAt) {
    return {
      isEligible: true,
      daysRemaining: 0,
      nextEligibleDate: null,
      lastDonatedDate: null,
    };
  }

  const lastDate = new Date(lastDonatedAt);
  const now = new Date();

  const nextEligibleDate = new Date(lastDate);
  nextEligibleDate.setDate(nextEligibleDate.getDate() + DONATION_COOLDOWN_DAYS);

  const diffTime = nextEligibleDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return {
    isEligible: daysRemaining <= 0,
    daysRemaining: Math.max(0, daysRemaining),
    nextEligibleDate,
    lastDonatedDate: lastDate,
  };
};

// "A+" বা "A_POSITIVE" যেকোনো ফরম্যাটকে Prisma BloodGroup enum-এ রূপান্তর
const normalizeBloodGroup = (group?: string): BloodGroup | undefined => {
  if (!group) return undefined;
  const formatted = group
    .trim()
    .toUpperCase()
    .replace('+', '_POSITIVE')
    .replace('-', '_NEGATIVE')
    .replace(/\s+/g, '_');

  const validGroups = Object.values(BloodGroup);
  return validGroups.includes(formatted as BloodGroup)
    ? (formatted as BloodGroup)
    : undefined;
};

// Nodemailer transporter
const createMailTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_APP_PASSWORD,
    },
  });
};

const createBloodRequestInDB = async (patientId: string, payload: any) => {
  const result = await prisma.bloodRequest.create({
    data: {
      patientId,
      bloodGroup: payload.bloodGroup,
      bagsNeeded: payload.bagsNeeded,
      hospitalName: payload.hospitalName,
      hospitalAddress: payload.hospitalAddress,
      city: payload.city,
      urgency: payload.urgency,
      neededBy: new Date(payload.neededBy),
      contactNumber: payload.contactNumber,
    },
  });
  return result;
};

const getMyRequestsFromDB = async (patientId: string) => {
  const result = await prisma.bloodRequest.findMany({
    where: {
      patientId,
      isDeleted: false,
    },
    include: {
      donations: {
        include: {
          donor: {
            select: {
              id: true,
              fullName: true,
              phoneNumber: true,
              email: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
  return result;
};

const updateMyRequestInDB = async (patientId: string, requestId: string, payload: any) => {
  const isExist = await prisma.bloodRequest.findFirst({
    where: { id: requestId, patientId, isDeleted: false },
  });

  if (!isExist) {
    throw new Error('Blood request not found or unauthorized!');
  }

  if (payload.neededBy) {
    payload.neededBy = new Date(payload.neededBy);
  }

  const result = await prisma.bloodRequest.update({
    where: { id: requestId },
    data: payload,
  });
  return result;
};

const deleteMyRequestInDB = async (patientId: string, requestId: string) => {
  const isExist = await prisma.bloodRequest.findFirst({
    where: { id: requestId, patientId, isDeleted: false },
  });

  if (!isExist) {
    throw new Error('Blood request not found or unauthorized!');
  }

  const result = await prisma.bloodRequest.update({
    where: { id: requestId },
    data: { isDeleted: true },
  });
  return result;
};

const getAllPendingRequestsFromDB = async () => {
  const result = await prisma.bloodRequest.findMany({
    where: {
      status: 'PENDING',
      isDeleted: false,
    },
    include: {
      patient: {
        select: {
          id: true,
          fullName: true,
          phoneNumber: true,
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
  });
  return result;
};

// [UPDATED] ৪ মাসের (১২০ দিন) কুলডাউন চেক + Accept করলে lastDonatedAt আপডেট
const acceptBloodRequestInDB = async (requestId: string, donorId: string) => {
  const [request, donor] = await Promise.all([
    prisma.bloodRequest.findUnique({
      where: { id: requestId, isDeleted: false },
    }),
    prisma.user.findUnique({
      where: { id: donorId, isDeleted: false },
      select: {
        id: true,
        fullName: true,
        lastDonatedAt: true,
        isAvailable: true,
      },
    }),
  ]);

  if (!request) {
    throw new Error('Blood request not found!');
  }

  if (request.status !== 'PENDING') {
    throw new Error('This blood request is no longer pending!');
  }

  if (!donor) {
    throw new Error('Donor not found!');
  }

  // ৪ মাসের আগে আবার Accept করতে গেলে এরর থ্রো করবে (ফ্রন্টএন্ডে Alert দেখাবে)
  const eligibility = checkDonorEligibility(donor.lastDonatedAt);
  if (!eligibility.isEligible && eligibility.lastDonatedDate && eligibility.nextEligibleDate) {
    const formattedLastDate = eligibility.lastDonatedDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const formattedNextDate = eligibility.nextEligibleDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    throw new Error(
      `আপনি ${formattedLastDate} তারিখে রক্ত দিয়েছেন। ৪ মাসের আগে (${formattedNextDate}-এর আগে, আরও ${eligibility.daysRemaining} দিন বাকি) নতুন ব্লাড রিকোয়েস্ট Accept করতে পারবেন না!`
    );
  }

  const donationDate = new Date();
  const nextEligibleDate = new Date(donationDate);
  nextEligibleDate.setDate(nextEligibleDate.getDate() + DONATION_COOLDOWN_DAYS);

  const result = await prisma.$transaction(async (tx) => {
    const updatedRequest = await tx.bloodRequest.update({
      where: { id: requestId },
      data: { status: 'IN_PROGRESS' },
    });

    const donation = await tx.donationRecord.create({
      data: {
        requestId: requestId,
        donorId: donorId,
        paymentStatus: 'PENDING',
      },
    });

    const updatedDonor = await tx.user.update({
      where: { id: donorId },
      data: {
        lastDonatedAt: donationDate,
        isAvailable: false,
      },
      select: {
        id: true,
        fullName: true,
        lastDonatedAt: true,
        isAvailable: true,
      },
    });

    return {
      updatedRequest,
      donation,
      updatedDonor,
      cooldownNotice: {
        lastDonatedAt: donationDate,
        nextEligibleDate,
        daysRemaining: DONATION_COOLDOWN_DAYS,
        message: `আপনি ${donationDate.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })} তারিখে রক্ত দিয়েছেন। ৪ মাসের আগে (${nextEligibleDate.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })}-এর আগে) আর রক্ত দিতে পারবেন না।`,
      },
    };
  });

  return result;
};

// ব্লাড গ্রুপ ও লোকেশন অনুযায়ী অ্যাক্টিভ ডোনারদের লিস্ট আনা
const getActiveDonorsForRequestFromDB = async (query: {
  bloodGroup?: string;
  city?: string;
  location?: string;
}) => {
  const parsedBloodGroup = normalizeBloodGroup(query.bloodGroup);
  const searchLocation = (query.location || query.city || '').trim();

  const whereCondition: any = {
    role: 'DONOR',
    isAvailable: true,
    isBlocked: false,
    isDeleted: false,
  };

  if (parsedBloodGroup) {
    whereCondition.bloodGroup = parsedBloodGroup;
  }

  if (searchLocation) {
    whereCondition.OR = [
      { city: { equals: searchLocation, mode: 'insensitive' } },
      { location: { contains: searchLocation, mode: 'insensitive' } },
    ];
  }

  const donors = await prisma.user.findMany({
    where: whereCondition,
    select: {
      id: true,
      fullName: true,
      email: true,
      phoneNumber: true,
      bloodGroup: true,
      city: true,
      location: true,
      isAvailable: true,
      lastDonatedAt: true,
    },
    orderBy: {
      createdAt: 'desc',
    },
  });

  return donors;
};

// সিলেক্ট করা অ্যাক্টিভ ডোনারদের ডাইনামিক ইমেইল পাঠানো
const sendDynamicEmailToDonorsInDB = async (
  senderId: string,
  payload: {
    donorIds?: string[];
    donors?: { email: string; fullName?: string; name?: string }[];
    requestId?: string;
    requestDetails: {
      patientName?: string;
      bloodGroup: string;
      bagsNeeded?: number | string;
      hospitalName: string;
      hospitalAddress?: string;
      city?: string;
      urgency?: string;
      neededBy?: string;
      contactNumber: string;
    };
  }
) => {
  let targetDonors: { email: string; fullName: string }[] = [];

  if (payload.donorIds && payload.donorIds.length > 0) {
    const dbDonors = await prisma.user.findMany({
      where: {
        id: { in: payload.donorIds },
        role: 'DONOR',
        isDeleted: false,
      },
      select: {
        email: true,
        fullName: true,
      },
    });
    targetDonors = dbDonors;
  } else if (payload.donors && payload.donors.length > 0) {
    targetDonors = payload.donors.map((d) => ({
      email: d.email,
      fullName: d.fullName || d.name || 'Donor',
    }));
  }

  if (targetDonors.length === 0) {
    throw new Error('No valid donors selected to send email!');
  }

  const transporter = createMailTransporter();
  const { requestDetails } = payload;

  const results = await Promise.allSettled(
    targetDonors.map((donor) => {
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
          <div style="background-color: #dc2626; color: #ffffff; padding: 18px 24px; text-align: center;">
            <h2 style="margin: 0; font-size: 20px;">🚨 Urgent Blood Request — ${requestDetails.bloodGroup}</h2>
          </div>
          <div style="padding: 24px; color: #1f2937; line-height: 1.6;">
            <p>Dear <strong>${donor.fullName}</strong>,</p>
            <p>An active blood request matching your blood group (<strong>${requestDetails.bloodGroup}</strong>) has been created. Please review the details below:</p>

            <div style="background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 14px 18px; border-radius: 8px; margin: 16px 0;">
              ${requestDetails.patientName ? `<p style="margin: 4px 0;"><strong>Patient:</strong> ${requestDetails.patientName}</p>` : ''}
              <p style="margin: 4px 0;"><strong>Blood Group:</strong> ${requestDetails.bloodGroup}</p>
              ${requestDetails.bagsNeeded ? `<p style="margin: 4px 0;"><strong>Bags Needed:</strong> ${requestDetails.bagsNeeded}</p>` : ''}
              <p style="margin: 4px 0;"><strong>Hospital:</strong> ${requestDetails.hospitalName}</p>
              ${requestDetails.hospitalAddress ? `<p style="margin: 4px 0;"><strong>Address:</strong> ${requestDetails.hospitalAddress}</p>` : ''}
              ${requestDetails.city ? `<p style="margin: 4px 0;"><strong>City:</strong> ${requestDetails.city}</p>` : ''}
              ${requestDetails.urgency ? `<p style="margin: 4px 0;"><strong>Urgency:</strong> ${requestDetails.urgency}</p>` : ''}
              ${requestDetails.neededBy ? `<p style="margin: 4px 0;"><strong>Needed By:</strong> ${new Date(requestDetails.neededBy).toLocaleString()}</p>` : ''}
              <p style="margin: 4px 0;"><strong>Contact Number:</strong> <a href="tel:${requestDetails.contactNumber}">${requestDetails.contactNumber}</a></p>
            </div>

            <p>If you are available to donate, please contact the number above as soon as possible.</p>
            <p style="margin-top: 24px; font-size: 13px; color: #6b7280;">Sent via <strong>LifeDrop</strong></p>
          </div>
        </div>
      `;

      return transporter.sendMail({
        from: `"LifeDrop" <${process.env.EMAIL_USER}>`,
        to: donor.email,
        subject: `Urgent ${requestDetails.bloodGroup} Blood Needed — ${requestDetails.hospitalName}`,
        html,
      });
    })
  );

  const sentCount = results.filter((r) => r.status === 'fulfilled').length;
  const failedCount = results.filter((r) => r.status === 'rejected').length;

  return {
    senderId,
    totalRequested: targetDonors.length,
    sentCount,
    failedCount,
  };
};

export const BloodRequestService = {
  createBloodRequestInDB,
  getMyRequestsFromDB,
  updateMyRequestInDB,
  deleteMyRequestInDB,
  getAllPendingRequestsFromDB,
  acceptBloodRequestInDB,
  getActiveDonorsForRequestFromDB,
  sendDynamicEmailToDonorsInDB,
};