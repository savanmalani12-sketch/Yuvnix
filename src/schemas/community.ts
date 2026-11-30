import { z } from 'zod';

export const communityCreationRequestSchema = z.object({
  proposed_name: z.string().trim().min(3, 'Enter at least 3 characters.').max(80, 'Use 80 characters or fewer.'),
  proposed_type: z.enum(['hostel', 'pg', 'apartment', 'other']),
  college_affiliation: z.string().trim().max(120, 'Use 120 characters or fewer.').optional(),
  address: z.string().trim().min(5, 'Enter the street address or a nearby landmark.').max(500, 'Use 500 characters or fewer.'),
  proposed_delivery_pickup_point: z.string().trim().min(2, 'Enter the delivery pickup point.').max(240, 'Use 240 characters or fewer.'),
  proposed_taxi_pickup_point: z.string().trim().min(2, 'Enter the cab pickup point.').max(240, 'Use 240 characters or fewer.'),
});

export type CommunityCreationRequestInput = z.infer<typeof communityCreationRequestSchema>;
