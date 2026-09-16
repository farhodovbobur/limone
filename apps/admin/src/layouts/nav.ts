import {
  ALL_ROLES,
  canAccess,
  type ModuleKey,
  type Role,
} from '../shared/access';
import { Icons, type AppIcon } from '../shared/icons';

export const NAV_SECTIONS = [
  'main',
  'catalog',
  'warehouse',
  'finance',
  'sales',
  'system',
] as const;

export type NavSection = (typeof NAV_SECTIONS)[number];

export interface NavItem {
  key: string;
  module: ModuleKey;
  path: string;
  icon: AppIcon;
  section: NavSection;
}

export const NAV: NavItem[] = [
  {
    key: 'dashboard',
    module: 'dashboard',
    path: '/',
    icon: Icons.dashboard,
    section: 'main',
  },

  {
    key: 'products',
    module: 'catalog',
    path: '/products',
    icon: Icons.products,
    section: 'catalog',
  },
  {
    key: 'categories',
    module: 'catalog',
    path: '/categories',
    icon: Icons.categories,
    section: 'catalog',
  },
  {
    key: 'brands',
    module: 'catalog',
    path: '/brands',
    icon: Icons.brands,
    section: 'catalog',
  },
  {
    key: 'sizes',
    module: 'catalog',
    path: '/sizes',
    icon: Icons.sizes,
    section: 'catalog',
  },
  {
    key: 'colors',
    module: 'catalog',
    path: '/colors',
    icon: Icons.colors,
    section: 'catalog',
  },

  {
    key: 'stock',
    module: 'warehouse',
    path: '/warehouse',
    icon: Icons.warehouse,
    section: 'warehouse',
  },
  {
    key: 'movements',
    module: 'warehouse',
    path: '/warehouse/movements',
    icon: Icons.reports,
    section: 'warehouse',
  },

  {
    key: 'prices',
    module: 'prices',
    path: '/prices',
    icon: Icons.prices,
    section: 'finance',
  },
  {
    key: 'rates',
    module: 'rates',
    path: '/exchange-rates',
    icon: Icons.rates,
    section: 'finance',
  },

  {
    key: 'orders',
    module: 'orders',
    path: '/orders',
    icon: Icons.orders,
    section: 'sales',
  },
  {
    key: 'reports',
    module: 'reports',
    path: '/reports',
    icon: Icons.reports,
    section: 'sales',
  },

  {
    key: 'users',
    module: 'users',
    path: '/users',
    icon: Icons.users,
    section: 'system',
  },
];

export const NAV_BY_ROLE: Record<Role, NavItem[]> = Object.fromEntries(
  ALL_ROLES.map((role) => [role, NAV.filter((n) => canAccess(n.module, role))]),
) as Record<Role, NavItem[]>;

export function findActiveNav(pathname: string): NavItem | undefined {
  return [...NAV]
    .sort((a, b) => b.path.length - a.path.length)
    .find((n) =>
      n.path === '/'
        ? pathname === '/'
        : pathname === n.path || pathname.startsWith(`${n.path}/`),
    );
}
