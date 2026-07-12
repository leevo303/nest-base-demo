import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { ExposeApi } from 'core/decorator/customApiProperty.decorator';
import { Gender, Role } from 'core/types/app.type';
import { Pagination } from 'core/types/response.type';
export class UserResponseDto {
  @Expose()
  @ApiProperty({
    example: 'uuid',
    description: 'Unique identifier for the user',
  })
  id: string;

  @Expose()
  @ApiProperty({
    example: 'ADMIN',
    enum: Role,
    description: 'The role of the user',
  })
  role: Role;

  @Expose()
  @ApiProperty({
    example: 'https://example.com/avatar.jpg',
    description: 'URL to the user avatar',
  })
  avatar: string;

  @Expose()
  @ApiProperty({
    example: 'John Doe',
    description: 'The full name of the user',
  })
  name: string;

  @Expose()
  @ApiProperty({
    example: 'john.doe@example.com',
    description: 'The email of the user',
  })
  email: string;

  @Expose()
  @ApiProperty({
    example: 'MALE',
    enum: Gender,
    description: 'The gender of the user',
  })
  gender: Gender;

  @Expose()
  @ApiProperty({
    example: '1990-01-01',
    description: 'The birth date of the user',
  })
  birthDate: Date;

  @Expose()
  @ApiProperty({ example: 'johndoe', description: 'The username of the user' })
  userName: string;

  @Expose()
  @ApiProperty({
    example: '2024-01-01T00:00:00.000Z',
    description: 'Timestamp when the user was created',
  })
  createdAt?: Date;

  @Expose()
  @ApiProperty({
    example: '2024-01-01T00:00:00.000Z',
    description: 'Timestamp when the user was last updated',
  })
  updatedAt?: Date;

  // Deliberately not exposed: `password` (hash) must never leave this DTO.
}

export class ListUserResponseDto extends Pagination<UserResponseDto> {
  @ExposeApi({ apiOption: { type: [UserResponseDto] } })
  items: UserResponseDto[];
}
