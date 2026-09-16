import type { Icon as PhosphorIcon, IconWeight } from '@phosphor-icons/react';
import {
  ArrowClockwiseIcon,
  ArrowLeftIcon,
  ArrowsLeftRightIcon,
  BellIcon,
  CaretRightIcon,
  CaretUpDownIcon,
  ChartBarIcon,
  CheckCircleIcon,
  CheckIcon,
  CircleIcon,
  CurrencyCircleDollarIcon,
  DesktopIcon,
  DeviceMobileIcon,
  DevicesIcon,
  FactoryIcon,
  FolderSimpleIcon,
  GlobeIcon,
  KeyIcon,
  LaptopIcon,
  LockIcon,
  MagnifyingGlassIcon,
  PackageIcon,
  PencilSimpleIcon,
  PlusIcon,
  PowerIcon,
  RulerIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  SignOutIcon,
  SquaresFourIcon,
  StackIcon,
  SwatchesIcon,
  TShirtIcon,
  TagIcon,
  TrayIcon,
  UserIcon,
  UsersIcon,
  WarehouseIcon,
  WarningIcon,
  XIcon,
} from '@phosphor-icons/react';
import type { ComponentType, SVGProps } from 'react';
import type { ModuleKey } from './access';

export interface IconProps {
  size?: number;
  className?: string;
  weight?: IconWeight;
  'aria-hidden'?: boolean;
}

export type AppIcon = ComponentType<IconProps>;

type HeroIcon = ComponentType<SVGProps<SVGSVGElement>>;

export const ph = (Icon: PhosphorIcon): AppIcon =>
  function PhosphorAdapted({
    size = 20,
    weight = 'regular',
    className,
    'aria-hidden': ariaHidden,
  }) {
    return (
      <Icon
        size={size}
        weight={weight}
        className={className}
        aria-hidden={ariaHidden}
      />
    );
  };

export const hero = (Outline: HeroIcon, Solid?: HeroIcon): AppIcon =>
  function HeroAdapted({
    size = 20,
    weight = 'regular',
    className,
    'aria-hidden': ariaHidden,
  }) {
    const Chosen = weight === 'fill' && Solid ? Solid : Outline;
    return (
      <Chosen
        width={size}
        height={size}
        className={className}
        aria-hidden={ariaHidden}
      />
    );
  };

export const custom = (d: string): AppIcon =>
  function CustomIcon({ size = 20, className, 'aria-hidden': ariaHidden }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 256 256"
        fill="currentColor"
        className={className}
        aria-hidden={ariaHidden}
      >
        <path d={d} />
      </svg>
    );
  };

const NAV_MARK = [
  'M40,56H256a8,8,0,0,1,0,16H40a8,8,0,0,1,0-16Z',
  'M40,120H256a8,8,0,0,1,0,16H40a8,8,0,0,1,0-16Z',
  'M40,184H192a8,8,0,0,1,0,16H40a8,8,0,0,1,0-16Z',
].join('');

export const Icons = {
  dashboard: ph(SquaresFourIcon),
  materials: ph(StackIcon),
  catalog: ph(PackageIcon),
  prices: ph(CurrencyCircleDollarIcon),
  warehouse: ph(WarehouseIcon),
  rates: ph(ArrowsLeftRightIcon),
  production: ph(FactoryIcon),
  users: ph(UsersIcon),
  orders: ph(ShoppingCartIcon),
  reports: ph(ChartBarIcon),
  products: ph(TShirtIcon),
  categories: ph(FolderSimpleIcon),
  brands: ph(TagIcon),
  sizes: ph(RulerIcon),
  colors: ph(SwatchesIcon),
  arrowLeft: ph(ArrowLeftIcon),
  lock: ph(LockIcon),
  bell: ph(BellIcon),
  caretRight: ph(CaretRightIcon),
  caretUpDown: ph(CaretUpDownIcon),
  sidebar: custom(NAV_MARK),
  logout: ph(SignOutIcon),
  user: ph(UserIcon),
  globe: ph(GlobeIcon),
  checkCircle: ph(CheckCircleIcon),
  circle: ph(CircleIcon),
  shieldCheck: ph(ShieldCheckIcon),
  key: ph(KeyIcon),
  devices: ph(DevicesIcon),
  laptop: ph(LaptopIcon),
  desktop: ph(DesktopIcon),
  mobile: ph(DeviceMobileIcon),
  search: ph(MagnifyingGlassIcon),
  plus: ph(PlusIcon),
  edit: ph(PencilSimpleIcon),
  power: ph(PowerIcon),
  retry: ph(ArrowClockwiseIcon),
  warning: ph(WarningIcon),
  inbox: ph(TrayIcon),
  close: ph(XIcon),
  check: ph(CheckIcon),
} satisfies Record<string, AppIcon>;

export const MODULE_ICONS: Record<ModuleKey, AppIcon> = {
  dashboard: Icons.dashboard,
  materials: Icons.materials,
  catalog: Icons.catalog,
  prices: Icons.prices,
  warehouse: Icons.warehouse,
  rates: Icons.rates,
  production: Icons.production,
  users: Icons.users,
  orders: Icons.orders,
  reports: Icons.reports,
};
