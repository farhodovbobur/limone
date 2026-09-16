export type Role =
  | 'admin'
  | 'superadmin'
  | 'director'
  | 'warehouse_keeper'
  | 'workshop_manager'
  | 'worker'
  | 'sales'
  | 'customer';

export const ALL_ROLES: readonly Role[] = [
  'admin',
  'superadmin',
  'director',
  'warehouse_keeper',
  'workshop_manager',
  'worker',
  'sales',
  'customer',
];

export const ADMIN_ROLES: readonly Role[] = ['admin', 'superadmin'];

const VIEWERS: readonly Role[] = [...ADMIN_ROLES, 'director'];

export type Access =
  | 'authenticated'
  | { readonly view: readonly Role[]; readonly write: readonly Role[] };

export const MODULE_ACCESS = {
  dashboard: 'authenticated',

  catalog: {
    view: [...ADMIN_ROLES, 'warehouse_keeper', 'workshop_manager'],
    write: [...ADMIN_ROLES, 'warehouse_keeper'],
  },

  prices: {
    view: [...VIEWERS, 'sales', 'warehouse_keeper', 'workshop_manager'],
    write: [...VIEWERS],
  },

  warehouse: {
    view: [...VIEWERS, 'warehouse_keeper', 'workshop_manager'],
    write: [...ADMIN_ROLES, 'warehouse_keeper'],
  },

  rates: {
    view: [...VIEWERS, 'warehouse_keeper', 'workshop_manager'],
    write: ADMIN_ROLES,
  },

  users: { view: ADMIN_ROLES, write: ADMIN_ROLES },

  materials: {
    view: [...VIEWERS, 'warehouse_keeper', 'workshop_manager'],
    write: [],
  },
  production: {
    view: [...VIEWERS, 'workshop_manager', 'worker'],
    write: [],
  },
  orders: { view: [...VIEWERS, 'sales'], write: [] },
  reports: {
    view: [...VIEWERS, 'warehouse_keeper', 'workshop_manager', 'sales'],
    write: [],
  },
} as const satisfies Record<string, Access>;

export type ModuleKey = keyof typeof MODULE_ACCESS;

const listOf = (
  moduleKey: ModuleKey,
  kind: 'view' | 'write',
): readonly string[] | 'authenticated' => {
  const access: Access = MODULE_ACCESS[moduleKey];
  return access === 'authenticated' ? 'authenticated' : access[kind];
};

export function canAccess(
  moduleKey: ModuleKey,
  role: string | undefined,
): boolean {
  const allowed = listOf(moduleKey, 'view');
  if (allowed === 'authenticated') return true;
  return role !== undefined && allowed.includes(role);
}

export function canWrite(
  moduleKey: ModuleKey,
  role: string | undefined,
): boolean {
  const allowed = listOf(moduleKey, 'write');
  if (allowed === 'authenticated') return false;
  return role !== undefined && allowed.includes(role);
}

export function viewRoles(moduleKey: ModuleKey): readonly Role[] | undefined {
  const access: Access = MODULE_ACCESS[moduleKey];
  return access === 'authenticated' ? undefined : access.view;
}

export function isAdminOnly(moduleKey: ModuleKey): boolean {
  const allowed = listOf(moduleKey, 'view');
  return (
    allowed !== 'authenticated' &&
    allowed.every((r) => (ADMIN_ROLES as readonly string[]).includes(r))
  );
}
