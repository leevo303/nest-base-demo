import { Body, Controller, Post, Put, Request } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ApiTags } from '@nestjs/swagger';
import { ApiBaseOkResponse } from 'core/decorator/apiOkResponse.decorator';
import { MessageCode } from 'core/constants/message.code';
import {
  LoginRequestDTO,
  RefreshTokenRequestDTO,
  ResetPasswordRequestDTO,
} from './dto/request.dto';
import { LoginResponseDTO } from './dto/response.dto';
import { BaseController } from 'core/controllers/api.controller';
import { Auth } from 'core/decorator/auth.decorator';

@ApiTags('Auth')
@Controller('auth')
export class AuthController extends BaseController {
  constructor(private readonly authService: AuthService) {
    super();
  }

  @Post('login')
  @ApiBaseOkResponse({
    description: 'Login',
    type: LoginResponseDTO,
    messageCodeRemark: `
    ${MessageCode.LOGIN_ID_NOT_FOUND}
    ${MessageCode.PASSWORD_INCORRECT}
    ${MessageCode.USER_INACTIVE}
    `,
  })
  async login(@Body() loginRequestDTO: LoginRequestDTO) {
    return this.successResponse(
      { data: await this.authService.login(loginRequestDTO) },
      LoginResponseDTO,
    );
  }

  @Put('refresh-token')
  @ApiBaseOkResponse({
    description: 'Refresh Token',
    type: LoginResponseDTO,
  })
  async refreshToken(@Body() refreshTokenDto: RefreshTokenRequestDTO) {
    return this.successResponse(
      { data: await this.authService.refreshToken(refreshTokenDto) },
      LoginResponseDTO,
    );
  }

  @Put('/change-password')
  @ApiBaseOkResponse({
    description: 'Change password',
    messageCodeRemark: `
      ${MessageCode.LOGIN_ID_NOT_FOUND}
      ${MessageCode.PASSWORD_INCORRECT}
      ${MessageCode.USER_INACTIVE}
      `,
    type: Object,
  })
  @Auth()
  async resetPassword(
    @Body() requestDto: ResetPasswordRequestDTO,
    @Request() request: Request,
  ) {
    return this.authService.changePassword(request.user.id, requestDto);
  }
}
