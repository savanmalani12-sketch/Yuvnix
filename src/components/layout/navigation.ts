import { Building2, CarFront, House, ShoppingBag, UserRound } from 'lucide-react';

export const destinations = [
  { label: 'Home', to: '/', icon: House },
  { label: 'Residences', to: '/communities', icon: Building2 },
  { label: 'Carts', to: '/carts', icon: ShoppingBag },
  { label: 'Rides', to: '/rides', icon: CarFront },
  { label: 'Profile', to: '/profile', icon: UserRound },
];
