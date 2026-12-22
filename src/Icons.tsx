import { Building2, ListChecks, MapPin, Menu, MessageCircle, MoveVertical, Package, Phone, Plus, X, CircleHelp } from 'lucide-react'
import type { LucideProps } from 'lucide-react'

// Official Lucide components; SVG paths are supplied by the icon package.
const icons = { building: Building2, process: ListChecks, pin: MapPin, menu: Menu, platform: MoveVertical, box: Package, phone: Phone, message: MessageCircle, plus: Plus, close: X, help: CircleHelp }
export type IconName = keyof typeof icons
export function Icon({ name, ...props }: LucideProps & { name: IconName }) {
  const Component = icons[name]
  return <Component size={24} strokeWidth={1.5} aria-hidden="true" {...props} />
}
