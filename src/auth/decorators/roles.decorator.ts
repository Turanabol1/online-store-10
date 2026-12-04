import { SetMetadata } from '@nestjs/common';
import type { Role } from '../../users/enums/role.enum.js';
import { ROLES_KEY } from '../auth.constants.js';

// Дозволені ролі для конкретного обробника або контролера
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
