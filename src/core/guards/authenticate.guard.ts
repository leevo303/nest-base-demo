import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { MessageCode } from 'core/constants/message.code';
import { IDataSign } from 'core/types/dataSign.type';
import { HttpException } from 'core/types/httpException.type';

@Injectable()
export class AuthenticateUser implements CanActivate {
  public constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      const request = context.switchToHttp().getRequest() as any;
      let token: string = (request.headers['x-access-token'] ||
        request.headers.authorization ||
        '') as string;

      const bearerPrefix = 'Bearer ';

      if (token.startsWith(bearerPrefix)) {
        token = token.slice(bearerPrefix.length, token.length);
      }

      if (token) {
        try {
          const payload: IDataSign =
            await this.jwtService.verifyAsync<IDataSign>(token);

          request.user = payload;

          return true;
        } catch (ex) {
          if (ex.name === 'TokenExpiredError') {
            throw new HttpException({
              statusCode: HttpStatus.FORBIDDEN,
              messageCode: MessageCode.TOKEN_EXPIRED,
              message: 'Token expired',
              data: null,
            });
          }

          throw new HttpException({
            statusCode: HttpStatus.UNAUTHORIZED,
            message: 'Unauthorized user!',
            data: null,
          });
        }
      }

      throw new HttpException({
        statusCode: HttpStatus.UNAUTHORIZED,
        message: 'Unauthorized user!',
        data: null,
      });
    } catch (ex) {
      if (ex.statusCode === HttpStatus.FORBIDDEN) {
        throw ex;
      }

      const isPublic = this.reflector.get<boolean>(
        'isPublic',
        context.getHandler(),
      );

      if (isPublic) {
        return true;
      }

      throw ex;
    }
  }
}
