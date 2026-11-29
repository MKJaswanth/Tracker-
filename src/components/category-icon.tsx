import {
  Briefcase,
  Car,
  Gift,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Receipt,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Tag,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";

const ICON_MAP = {
  "shopping-basket": ShoppingBasket,
  utensils: Utensils,
  car: Car,
  zap: Zap,
  home: Home,
  "heart-pulse": HeartPulse,
  "shopping-bag": ShoppingBag,
  gift: Gift,
  receipt: Receipt,
  briefcase: Briefcase,
  laptop: Laptop,
  landmark: Landmark,
  sparkles: Sparkles,
  wallet: Wallet,
  tag: Tag,
} as const;

export function CategoryIcon({
  icon,
  className = "h-4 w-4",
}: {
  icon: string;
  className?: string;
}) {
  const IconComp = ICON_MAP[icon as keyof typeof ICON_MAP] || Tag;
  return <IconComp className={className} />;
}
