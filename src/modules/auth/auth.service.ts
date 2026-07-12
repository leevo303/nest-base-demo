import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RootService } from 'core/services/root.service';
import { UserService } from 'modules/user/user.service';
import {
  LoginRequestDTO,
  RefreshTokenRequestDTO,
  ResetPasswordRequestDTO,
} from './dto/request.dto';
import { MessageCode } from 'core/constants/message.code';
import { LoginResponseDTO } from './dto/response.dto';
import { comparePassword, hashPassword } from 'core/utils';
import { isEmpty } from 'lodash';
import { IDataSign } from 'core/types/dataSign.type';
import { JwtService } from '@nestjs/jwt';
import { UserStatus } from 'modules/user/entities/user.entity';

@Injectable()
export class AuthService extends RootService {
  constructor(
    private readonly configService: ConfigService,
    private userService: UserService,
    private readonly jwtService: JwtService,
  ) {
    super();
  }

  async refreshToken(refreshTokenDto: RefreshTokenRequestDTO) {
    let payload: IDataSign | undefined = undefined;
    try {
      payload = await this.jwtService.verifyAsync<IDataSign>(
        refreshTokenDto.refreshToken,
      );
    } catch {
      // Invalid/expired refresh token falls through to the 401 below.
    }

    if (!payload) {
      return this.failResponse({
        statusCode: HttpStatus.UNAUTHORIZED,
      });
    }

    const user = await this.userService.findOne({
      where: { id: payload.id },
    });

    if (!user) {
      return this.failResponse({
        statusCode: HttpStatus.NOT_FOUND,
        message: MessageCode.LOGIN_ID_NOT_FOUND,
      });
    }

    if (user.status === UserStatus.INACTIVE) {
      return this.failResponse({
        statusCode: HttpStatus.NOT_FOUND,
        message: MessageCode.USER_INACTIVE,
      });
    }

    const payloadSigned: IDataSign = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    return await this.getTokens(payloadSigned);
  }

  async changePassword(userId: string, body: ResetPasswordRequestDTO) {
    const user = await this.userService.findOneBy({ id: userId });
    if (!user) {
      return this.failResponse({
        statusCode: HttpStatus.NOT_FOUND,
        message: MessageCode.USER_NOT_FOUND,
      });
    }

    if (!(await comparePassword(body.currentPassword, user.password))) {
      return this.failResponse({
        statusCode: HttpStatus.BAD_REQUEST,
        message: MessageCode.PASSWORD_INCORRECT,
      });
    }

    user.password = await hashPassword(body.newPassword);

    return this.userService.update(user.id, user);
  }

  async login(loginRequestDTO: LoginRequestDTO) {
    const user = await this.userService.findOne({
      where: { userName: loginRequestDTO.userName },
    });

    const validateMessageErrors: Partial<
      Record<keyof LoginRequestDTO, string>
    > = {};

    if (!user) {
      validateMessageErrors.userName = MessageCode.LOGIN_ID_NOT_FOUND;
    } else if (
      !(await comparePassword(loginRequestDTO.password, user.password))
    ) {
      validateMessageErrors.password = MessageCode.PASSWORD_INCORRECT;
    }

    if (!user || !isEmpty(validateMessageErrors)) {
      return this.failResponse({
        statusCode: HttpStatus.BAD_REQUEST,
        messageErrors: validateMessageErrors,
      });
    }

    const payloadSigned: IDataSign = {
      email: user.email,
      id: user.id,
      role: user.role,
    };

    return await this.getTokens(payloadSigned);
  }

  private async getTokens(payload: IDataSign): Promise<LoginResponseDTO> {
    const accessTokenExpiresIn = this.configService.get('JWT_AUTH_IN');
    const refreshTokenExpireIn = this.configService.get('JWT_REFRESH_IN');

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, { expiresIn: accessTokenExpiresIn }),
      this.jwtService.signAsync(payload, { expiresIn: refreshTokenExpireIn }),
    ]);

    return { accessToken, refreshToken };
  }
}
