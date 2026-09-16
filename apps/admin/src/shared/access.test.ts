import { describe, expect, it } from 'vitest';
import { NAV, NAV_BY_ROLE } from '../layouts/nav';
import {
  ALL_ROLES,
  canAccess,
  canWrite,
  isAdminOnly,
  MODULE_ACCESS,
  type ModuleKey,
  type Role,
} from './access';

const EXPECTED: Record<
  ModuleKey,
  { view: Role[] | 'authenticated'; write: Role[] }
> = {
  dashboard: { view: 'authenticated', write: [] },

  catalog: {
    view: ['admin', 'superadmin', 'warehouse_keeper', 'workshop_manager'],
    write: ['admin', 'superadmin', 'warehouse_keeper'],
  },
  prices: {
    view: [
      'admin',
      'superadmin',
      'director',
      'sales',
      'warehouse_keeper',
      'workshop_manager',
    ],
    write: ['admin', 'superadmin', 'director'],
  },
  warehouse: {
    view: [
      'admin',
      'superadmin',
      'director',
      'warehouse_keeper',
      'workshop_manager',
    ],
    write: ['admin', 'superadmin', 'warehouse_keeper'],
  },
  rates: {
    view: [
      'admin',
      'superadmin',
      'director',
      'warehouse_keeper',
      'workshop_manager',
    ],
    write: ['admin', 'superadmin'],
  },

  users: { view: ['admin', 'superadmin'], write: ['admin', 'superadmin'] },

  materials: {
    view: [
      'admin',
      'superadmin',
      'director',
      'warehouse_keeper',
      'workshop_manager',
    ],
    write: [],
  },
  production: {
    view: ['admin', 'superadmin', 'director', 'workshop_manager', 'worker'],
    write: [],
  },
  orders: { view: ['admin', 'superadmin', 'director', 'sales'], write: [] },
  reports: {
    view: [
      'admin',
      'superadmin',
      'director',
      'warehouse_keeper',
      'workshop_manager',
      'sales',
    ],
    write: [],
  },
};

const mayView = (moduleKey: ModuleKey, role: Role): boolean => {
  const { view } = EXPECTED[moduleKey];
  return view === 'authenticated' || view.includes(role);
};

describe('MODULE_ACCESS — who may open a module', () => {
  for (const moduleKey of Object.keys(EXPECTED) as ModuleKey[]) {
    for (const role of ALL_ROLES) {
      const allowed = mayView(moduleKey, role);
      it(`${role} ${allowed ? 'sees' : 'does NOT see'} ${moduleKey}`, () => {
        expect(canAccess(moduleKey, role)).toBe(allowed);
      });
    }
  }

  it('the expected table covers every module, no more, no less', () => {
    expect(Object.keys(EXPECTED).sort()).toEqual(
      Object.keys(MODULE_ACCESS).sort(),
    );
  });

  it('unknown or missing role sees nothing restricted', () => {
    expect(canAccess('users', undefined)).toBe(false);
    expect(canAccess('users', 'ghost')).toBe(false);
    expect(canAccess('dashboard', undefined)).toBe(true);
  });
});

describe('MODULE_ACCESS — who may change something', () => {
  for (const moduleKey of Object.keys(EXPECTED) as ModuleKey[]) {
    for (const role of ALL_ROLES) {
      const allowed = EXPECTED[moduleKey].write.includes(role);
      it(`${role} ${allowed ? 'may' : 'may NOT'} write ${moduleKey}`, () => {
        expect(canWrite(moduleKey, role)).toBe(allowed);
      });
    }
  }

  it('never lets someone write a module they cannot even open', () => {
    for (const moduleKey of Object.keys(EXPECTED) as ModuleKey[]) {
      for (const role of ALL_ROLES) {
        if (canWrite(moduleKey, role)) {
          expect(canAccess(moduleKey, role)).toBe(true);
        }
      }
    }
  });

  it('gives the dashboard no write concept at all', () => {
    for (const role of ALL_ROLES) {
      expect(canWrite('dashboard', role)).toBe(false);
    }
  });

  it('separates reading a price from setting one', () => {
    expect(canAccess('prices', 'sales')).toBe(true);
    expect(canWrite('prices', 'sales')).toBe(false);
    expect(canWrite('prices', 'director')).toBe(true);
    expect(canWrite('warehouse', 'director')).toBe(false);
    expect(canAccess('catalog', 'director')).toBe(false);
  });
});

describe('isAdminOnly (sidebar lock badge)', () => {
  it('flags exactly the users module', () => {
    const flagged = (Object.keys(MODULE_ACCESS) as ModuleKey[]).filter((k) =>
      isAdminOnly(k),
    );
    expect(flagged).toEqual(['users']);
  });
});

describe('NAV_BY_ROLE', () => {
  for (const role of ALL_ROLES) {
    it(`${role} nav matches the matrix`, () => {
      const expectedKeys = NAV.filter((n) => mayView(n.module, role)).map(
        (n) => n.key,
      );
      expect(NAV_BY_ROLE[role].map((n) => n.key)).toEqual(expectedKeys);
    });
  }

  it('every nav item points at a module the matrix knows', () => {
    for (const item of NAV) {
      expect(Object.keys(EXPECTED)).toContain(item.module);
    }
  });

  it('keeps each section contiguous, or headings would repeat', () => {
    const seen = new Set<string>();
    let previous = '';
    for (const item of NAV) {
      if (item.section !== previous) {
        expect(seen.has(item.section)).toBe(false);
        seen.add(item.section);
        previous = item.section;
      }
    }
  });
});
