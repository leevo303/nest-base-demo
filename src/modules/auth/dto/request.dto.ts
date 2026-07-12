import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, Matches, MaxLength, MinLength } from 'class-validator';
import { validateRegex } from 'core/constants/regex.constants';
import { Password } from 'core/decorator/password.decorator';

export class LoginRequestDTO {
  @ApiProperty({ required: true })
  @Matches(validateRegex.loginId)
  @IsNotEmpty()
  userName: string;

  @ApiProperty({ required: true })
  @MaxLength(255)
  @MinLength(8)
  @IsNotEmpty()
  password: string;
}

export class RefreshTokenRequestDTO {
  @ApiProperty()
  @IsNotEmpty()
  @MaxLength(1024)
  refreshToken: string;
}

export class ResetPasswordRequestDTO {
  @ApiProperty({ required: true })
  @MaxLength(255)
  @MinLength(8)
  @IsNotEmpty()
  currentPassword: string;

  @ApiProperty({ required: true })
  @MaxLength(255)
  @MinLength(8)
  @IsNotEmpty()
  @Password()
  newPassword: string;
}
