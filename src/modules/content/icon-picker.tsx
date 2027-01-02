import {
  Activity,
  ArrowUpDown,
  Award,
  Baby,
  Banknote,
  BedDouble,
  BrickWall,
  Building,
  Car,
  Cctv,
  ChartLine,
  Check,
  CircleLetterP,
  Clapperboard,
  Clock,
  CloudRain,
  Coffee,
  Compass,
  Droplets,
  Dumbbell,
  Fence,
  FileText,
  FireExtinguisher,
  Flame,
  Flower2,
  Footprints,
  Gamepad2,
  Heart,
  House,
  KeyRound,
  LandPlot,
  Landmark,
  Layers,
  LayoutGrid,
  Leaf,
  Lightbulb,
  Mail,
  Map,
  MapPin,
  PanelsTopLeft,
  PartyPopper,
  Phone,
  PhoneCall,
  Presentation,
  Recycle,
  School,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sofa,
  Sparkles,
  Store,
  Tag,
  TentTree,
  Trees,
  Umbrella,
  Users,
  Utensils,
  Volleyball,
  WashingMachine,
  WavesArrowDown,
  WavesLadder,
  Wifi,
  Wrench,
  Zap,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/** Same names as the API's ICONS (api/src/modules/cms/fields.ts) and the website's Icons.jsx; the API validates every value again. */
const ICONS: Record<string, { label: string; Icon: LucideIcon }> = {
  home: { label: 'Home', Icon: House },
  building: { label: 'Building', Icon: Building },
  plot: { label: 'Plot', Icon: Layers },
  store: { label: 'Shop', Icon: Store },
  bed: { label: 'Bed', Icon: BedDouble },
  area: { label: 'Area', Icon: PanelsTopLeft },
  key: { label: 'Key', Icon: KeyRound },
  pin: { label: 'Map pin', Icon: MapPin },
  map: { label: 'Map', Icon: Map },
  chart: { label: 'Chart', Icon: ChartLine },
  shield: { label: 'Security', Icon: ShieldCheck },
  doc: { label: 'Document', Icon: FileText },
  bank: { label: 'Bank / temple', Icon: Landmark },
  tag: { label: 'Tag', Icon: Tag },
  users: { label: 'People', Icon: Users },
  award: { label: 'Award', Icon: Award },
  check: { label: 'Check', Icon: Check },
  spark: { label: 'Sparkle', Icon: Sparkles },
  heart: { label: 'Heart', Icon: Heart },
  phone: { label: 'Phone', Icon: Phone },
  mail: { label: 'Mail', Icon: Mail },
  clock: { label: 'Clock', Icon: Clock },
  search: { label: 'Search', Icon: Search },
  pool: { label: 'Swimming pool', Icon: WavesLadder },
  gym: { label: 'Gym', Icon: Dumbbell },
  jogging: { label: 'Jogging track', Icon: Footprints },
  kids: { label: 'Kids', Icon: Baby },
  sports: { label: 'Sports court', Icon: Volleyball },
  games: { label: 'Indoor games', Icon: Gamepad2 },
  golf: { label: 'Golf', Icon: LandPlot },
  meditation: { label: 'Meditation', Icon: Leaf },
  park: { label: 'Park', Icon: Trees },
  garden: { label: 'Garden', Icon: Flower2 },
  terrace: { label: 'Terrace', Icon: Umbrella },
  cabana: { label: 'Cabana', Icon: TentTree },
  lounge: { label: 'Lounge', Icon: Sofa },
  party: { label: 'Party hall', Icon: PartyPopper },
  theatre: { label: 'Theatre', Icon: Clapperboard },
  meeting: { label: 'Meeting room', Icon: Presentation },
  school: { label: 'School', Icon: School },
  food: { label: 'Food', Icon: Utensils },
  cafe: { label: 'Cafe', Icon: Coffee },
  shopping: { label: 'Shopping', Icon: ShoppingCart },
  laundry: { label: 'Laundry', Icon: WashingMachine },
  atm: { label: 'ATM', Icon: Banknote },
  parking: { label: 'Parking', Icon: CircleLetterP },
  car: { label: 'Car', Icon: Car },
  lift: { label: 'Lift', Icon: ArrowUpDown },
  wifi: { label: 'Wi-Fi', Icon: Wifi },
  cctv: { label: 'CCTV', Icon: Cctv },
  gate: { label: 'Gate', Icon: Fence },
  wall: { label: 'Wall', Icon: BrickWall },
  intercom: { label: 'Intercom', Icon: PhoneCall },
  power: { label: 'Power', Icon: Zap },
  light: { label: 'Light', Icon: Lightbulb },
  water: { label: 'Water', Icon: Droplets },
  rain: { label: 'Rainwater', Icon: CloudRain },
  drainage: { label: 'Drainage', Icon: WavesArrowDown },
  recycle: { label: 'Recycling', Icon: Recycle },
  gas: { label: 'Gas', Icon: Flame },
  fire: { label: 'Fire safety', Icon: FireExtinguisher },
  earthquake: { label: 'Earthquake safe', Icon: Activity },
  maintenance: { label: 'Maintenance', Icon: Wrench },
  paving: { label: 'Paving', Icon: LayoutGrid },
  compass: { label: 'Vastu / compass', Icon: Compass },
};

interface Props {
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  /** Adds "Automatic", which leaves the icon unset. */
  optional: boolean;
  label: string;
  id?: string;
  'aria-describedby'?: string;
}

/** Every icon of the website, to choose by sight. */
export function IconPicker({ value, onChange, optional, label, id, 'aria-describedby': describedBy }: Props) {
  const choices = [
    ...(optional ? [{ name: undefined, label: 'Automatic', Icon: WandSparkles }] : []),
    ...Object.entries(ICONS).map(([name, icon]) => ({ name, ...icon })),
  ];
  return (
    <div id={id} role="group" aria-label={label} aria-describedby={describedBy} className="grid max-h-80 grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 overflow-y-auto rounded-lg border p-2">
      {choices.map(({ name, label: text, Icon }) => (
        <button
          key={name ?? 'automatic'}
          type="button"
          aria-pressed={value === name}
          onClick={() => onChange(name)}
          className={cn(
            'flex flex-col items-center gap-1.5 rounded-md border border-transparent px-1 py-2.5 text-center text-xs text-muted hover:bg-surface-muted hover:text-foreground',
            value === name && 'border-primary bg-surface-muted font-medium text-foreground',
          )}
        >
          <Icon className="size-5" aria-hidden />
          {text}
        </button>
      ))}
    </div>
  );
}
