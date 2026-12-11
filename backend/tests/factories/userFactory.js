import bcrypt from 'bcryptjs';
import prisma from '../../src/config/db.js';
import { nextTestPhone } from './phone.js';

/**
 * Role presets matching product labels → UserRole + Designation.
 * JWT auth uses UserRole; Team Leader / Telecaller / Sales Executive are designations.
 */
export const ROLE_PRESETS = {
  SUPER_ADMIN: { role: 'SUPER_ADMIN', designation: 'ADMIN', label: 'Super Admin' },
  MANAGER: { role: 'MANAGER', designation: 'MANAGER', label: 'Manager' },
  TEAM_LEADER: { role: 'SALES_EMPLOYEE', designation: 'TEAM_LEADER', label: 'Team Leader' },
  SALES_EXECUTIVE: {
    role: 'SALES_EMPLOYEE',
    designation: 'SALES_EXECUTIVE',
    label: 'Sales Executive',
  },
  TELECALLER: { role: 'SALES_EMPLOYEE', designation: 'TELECALLER', label: 'Telecaller' },
};

let userSeq = 0;

/**
 * @param {string} companyId
 * @param {keyof typeof ROLE_PRESETS | object} roleOrOverrides
 * @param {object} [overrides]
 */
export async function createUserFactory(
  companyId,
  roleOrOverrides = 'SALES_EXECUTIVE',
  overrides = {}
) {
  userSeq += 1;
  const n = userSeq;

  let preset = ROLE_PRESETS.SALES_EXECUTIVE;
  let extra = overrides;
  if (typeof roleOrOverrides === 'string') {
    preset = ROLE_PRESETS[roleOrOverrides] || ROLE_PRESETS.SALES_EXECUTIVE;
  } else if (roleOrOverrides && typeof roleOrOverrides === 'object') {
    extra = { ...roleOrOverrides, ...overrides };
    if (extra.preset && ROLE_PRESETS[extra.preset]) {
      preset = ROLE_PRESETS[extra.preset];
    } else if (extra.role) {
      preset = {
        role: extra.role,
        designation: extra.designation || null,
        label: extra.label || extra.role,
      };
    }
  }

  const password = extra.password || 'Test@1234A';
  const passwordHash = extra.passwordHash || (await bcrypt.hash(password, 8));
  const email =
    extra.email ||
    `${String(preset.label || 'user')
      .toLowerCase()
      .replace(/\s+/g, '.')}.${n}@pexbit.test`;

  const user = await prisma.user.create({
    data: {
      companyId,
      name: extra.name || `Test ${preset.label} ${n}`,
      email: String(email).toLowerCase(),
      phone: extra.phone || nextTestPhone(),
      passwordHash,
      role: preset.role,
      designation: extra.designation !== undefined ? extra.designation : preset.designation,
      gender: extra.gender ?? null,
      department: extra.department || 'Sales',
      status: extra.status || 'ACTIVE',
      presenceStatus: extra.presenceStatus || 'AVAILABLE',
    },
  });

  return { ...user, plainPassword: password };
}
