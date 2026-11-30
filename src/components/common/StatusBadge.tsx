import { Check, Clock, Info, Lock, ShoppingCart, User, X, CircleX, Car } from 'lucide-react';
import React from 'react';
import { Badge } from '@/components/ui/badge';
import type { CommunityRequestStatus, GroupCartStatus, SharedRideStatus } from '@/types';

type AnyStatus = CommunityRequestStatus | GroupCartStatus | SharedRideStatus;

interface StatusBadgeProps {
  status: AnyStatus;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className }) => {
  switch (status) {
    case 'open':
      return (
        <Badge variant="outline" className={className}>
          <User size={14} /> Open
        </Badge>
      );
    case 'locked':
      return (
        <Badge variant="warning" className={className}>
          <Lock size={14} /> Locked
        </Badge>
      );
    case 'ordered':
      return (
        <Badge variant="accent" className={className}>
          <ShoppingCart size={14} /> Ordered
        </Badge>
      );
    case 'completed':
      return (
        <Badge variant="secondary" className={className}>
          <Check size={14} /> Completed
        </Badge>
      );
    case 'cancelled':
    case 'rejected':
      return (
        <Badge variant="destructive" className={className}>
          <CircleX size={14} /> {status === 'cancelled' ? 'Cancelled' : 'Rejected'}
        </Badge>
      );
    case 'full':
      return (
        <Badge variant="secondary" className={className}>
          <X size={14} /> Full
        </Badge>
      );
    case 'departed':
      return (
        <Badge variant="secondary" className={className}>
          <Car size={14} /> Departed
        </Badge>
      );
    case 'pending':
      return (
        <Badge variant="warning" className={className}>
          <Clock size={14} /> Under Review
        </Badge>
      );
    case 'approved':
      return (
        <Badge variant="success" className={className}>
          <Check size={14} /> Approved
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className={className}>
          <Info size={14} /> {status}
        </Badge>
      );
  }
};
