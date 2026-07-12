import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from 'core/decorator/role.decorator';
import { Role } from 'core/types/app.type';
import { IDataSign } from 'core/types/dataSign.type';
import { HttpException } from 'core/types/httpException.type';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles?.length) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest() as {
      user?: IDataSign;
    };

    if (user?.role && requiredRoles.includes(user.role)) {
      return true;
    }

    throw new HttpException({
      statusCode: HttpStatus.FORBIDDEN,
      message: 'Forbidden resource',
      data: null,
    });
  }
}
