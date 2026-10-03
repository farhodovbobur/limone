import { RoleCode } from '../shared/enums/role.enum';

export const CASH_READERS = [
  RoleCode.ADMIN,
  RoleCode.SUPERADMIN,
  RoleCode.DIRECTOR,
] as const;

export const CASH_EDITORS = [RoleCode.ADMIN, RoleCode.SUPERADMIN] as const;
