import { RoleCode } from '../shared/enums/role.enum';

export const SALES_READERS = [
  RoleCode.ADMIN,
  RoleCode.SUPERADMIN,
  RoleCode.DIRECTOR,
  RoleCode.SALES,
] as const;

export const SALES_EDITORS = [
  RoleCode.ADMIN,
  RoleCode.SUPERADMIN,
  RoleCode.SALES,
] as const;
