import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  HttpCode,
  Request,
  HttpStatus,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { UserService } from './user.service';
import { ListUserResponseDto, UserResponseDto } from './dto/response.dto';
import {
  CreateUserRequestDto,
  QueryGetAllUserRequestDto,
  UpdateUserRequestDto,
} from './dto/request.dto';
import { User } from './entities/user.entity';
import { BaseController } from 'core/controllers/api.controller';
import { Auth } from 'core/decorator/auth.decorator';
import { MessageCode } from 'core/constants/message.code';
import { Role } from 'core/types/app.type';
import { IDataSign } from 'core/types/dataSign.type';

@ApiTags('users') // Tag Swagger cho nhóm user APIs
@Controller('users')
@Auth()
export class UserController extends BaseController {
  constructor(private readonly userService: UserService) {
    super();
  }

  @Get()
  @ApiOperation({ summary: 'Get all users' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of all users',
    type: ListUserResponseDto,
  })
  @Auth(Role.ADMIN, Role.ROOT)
  async findAll(@Query() searchUserDto: QueryGetAllUserRequestDto) {
    const data = await this.userService.findAll(searchUserDto);

    return this.paginatedResponse(data, searchUserDto, ListUserResponseDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The user object',
    type: UserResponseDto,
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
  async findOne(
    @Param('id') id: string,
    @Request() request: Request & { user: IDataSign },
  ) {
    const requester = request.user;
    const isSelf = requester.id === id;
    const isPrivileged =
      requester.role === Role.ADMIN || requester.role === Role.ROOT;

    if (!isSelf && !isPrivileged) {
      return this.failResponse({ statusCode: HttpStatus.FORBIDDEN });
    }

    const user = await this.userService.findOneByOrFail({ id });
    return this.successResponse({ data: user }, UserResponseDto);
  }

  /**
   * Tạo một người dùng mới
   */
  @Post()
  @ApiOperation({ summary: 'Create a new user' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The created user',
    type: UserResponseDto,
  })
  @Auth(Role.ADMIN, Role.ROOT)
  async create(@Body() createUserDto: CreateUserRequestDto) {
    const user = await this.userService.findOneBy({
      userName: createUserDto.userName,
    });
    if (user) {
      return this.failResponse({
        statusCode: HttpStatus.BAD_REQUEST,
        message: MessageCode.USER_NAME_IS_EXISTED,
      });
    }
    const data = await this.userService.create(
      createUserDto as unknown as User,
    );

    return this.successResponse({ data: data }, UserResponseDto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a user by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The updated user',
    type: UserResponseDto,
  })
  @Auth(Role.ADMIN, Role.ROOT)
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserRequestDto,
  ) {
    await this.userService.findOneByOrFail({ id });

    await this.userService.update(id, updateUserDto as User);

    return this.successResponse();
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a user by ID (soft delete)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'User successfully deleted',
  })
  @Auth(Role.ADMIN, Role.ROOT)
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'User not found' })
  async softDelete(@Param('id') id: string) {
    return this.userService.softRemove({ id });
  }
}
