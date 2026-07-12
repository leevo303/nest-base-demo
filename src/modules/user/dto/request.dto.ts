import { ApiProperty, OmitType, PartialType } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDate,
  MinLength,
  IsEnum,
  IsEmail,
  Length,
  MaxLength,
  IsNotEmpty,
} from 'class-validator';
import { Gender, Role } from 'core/types/app.type';
import { PaginationRequestDto } from 'core/types/pagination.type';
import { Password } from 'core/decorator/password.decorator';

export class CreateUserRequestDto {
  @ApiProperty({
    example: 'ADMIN',
    enum: Role,
    description: 'The role of the user',
  })
  @IsEnum(Role)
  role: Role;

  @ApiProperty({
    example: 'https://example.com/avatar.jpg',
    description: 'URL to the user avatar',
  })
  @IsString()
  @IsOptional()
  avatar?: string;

  @ApiProperty({
    example: 'John Doe',
    description: 'The full name of the user',
  })
  @IsString()
  @MinLength(3)
  name: string;

  @ApiProperty({
    example: 'john.doe@example.com',
    description: 'The email of the user',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    example: 'MALE',
    enum: Gender,
    description: 'The gender of the user',
  })
  @IsEnum(Gender)
  @IsOptional()
  gender?: Gender;

  @ApiProperty({
    example: '1990-01-01',
    description: 'The birth date of the user',
  })
  @IsDate()
  @IsOptional()
  birthDate?: Date;

  @ApiProperty({ example: 'johndoe', description: 'The username of the user' })
  @IsString()
  @Length(3, 255)
  userName: string;

  @ApiProperty({ required: true })
  @MaxLength(255)
  @MinLength(8)
  @IsNotEmpty()
  @Password()
  password: string;
}

// `password` is intentionally omitted: updates never re-hash it, so it must
// go through AuthService.changePassword instead (see auth/auth.controller.ts).
export class UpdateUserRequestDto extends PartialType(
  OmitType(CreateUserRequestDto, ['password'] as const),
) {}

export class QueryGetAllUserRequestDto extends PaginationRequestDto {
  @ApiProperty({
    example: 'ADMIN',
    enum: Role,
    required: false,
    description: 'The role of the user',
  })
  @IsOptional()
  @IsEnum(Role)
  role: Role;

  @ApiProperty({
    description: 'The name or part of the name to search for',
    required: false,
    example: 'John',
  })
  @IsString()
  @IsOptional()
  @MinLength(1, { message: 'Name must be at least 1 character long' })
  name: string;
}
