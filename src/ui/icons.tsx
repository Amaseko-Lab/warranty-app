import { Bike, Camera, ChefHat, Gamepad2, Headphones, House, Laptop, Package, Smartphone, Watch, type LucideIcon } from 'lucide-react';
import type { Kind } from '../domain/item';

export const KIND: Record<Kind, { label: string; icon: LucideIcon; tint: string }> = {
  phone: { label: 'Phone', icon: Smartphone, tint: 'teal' },
  computer: { label: 'Computer', icon: Laptop, tint: 'blue' },
  audio: { label: 'Audio', icon: Headphones, tint: 'violet' },
  camera: { label: 'Camera', icon: Camera, tint: 'sand' },
  game: { label: 'Games', icon: Gamepad2, tint: 'rose' },
  home: { label: 'Home', icon: House, tint: 'teal' },
  kitchen: { label: 'Kitchen', icon: ChefHat, tint: 'sand' },
  wear: { label: 'Wearable', icon: Watch, tint: 'blue' },
  transport: { label: 'Transport', icon: Bike, tint: 'rose' },
  other: { label: 'Other', icon: Package, tint: 'grey' },
};

export function KindIcon({ kind, size = 22 }: { kind: Kind; size?: number }) {
  const { icon: Icon, tint } = KIND[kind];
  return (
    <span className={`kind tint-${tint}`} aria-hidden="true">
      <Icon size={size} strokeWidth={1.9} />
    </span>
  );
}
