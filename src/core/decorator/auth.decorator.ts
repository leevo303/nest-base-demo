import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthenticateUser } from 'core/guards/authenticate.guard';
import { RolesGuard } from 'core/guards/roles.guard';
import { Role } from 'core/types/app.type';
import { Roles } from './role.decorator';

/**
 * Requires a valid access token, and — when roles are given — restricts
 * the route to those roles. Bundles the guards that used to be applied by
 * hand on every controller (the one place that forgot AuthenticateUser
 * ended up fully public).
 */
export function Auth(...roles: Role[]) {
  return applyDecorators(
    ApiBearerAuth('x-access-token'),
    Roles(...roles),
    UseGuards(AuthenticateUser, RolesGuard),
  );
}
