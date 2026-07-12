import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, In, Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { BaseService } from 'core/services/base.service';
import { hashPassword } from 'core/utils';
import { QueryGetAllUserRequestDto } from './dto/request.dto';

@Injectable()
export class UserService extends BaseService<User> {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {
    super(userRepository);
  }

  async findAll(searchUserDto: QueryGetAllUserRequestDto) {
    const { page = 1, perPage = 10 } = searchUserDto;
    const skip = (page - 1) * perPage;
    const where: FindOptionsWhere<User> = {};

    if (searchUserDto.name) {
      where.name = ILike(`%${searchUserDto.name}%`);
    }

    if (searchUserDto.role) {
      where.role = In([searchUserDto.role]);
    }

    const data = await this.findAndCount({
      where,
      skip,
      take: perPage,
    });

    return {
      result: data[0],
      total: data[1],
    };
  }

  async create(userData: User) {
    const user = this.userRepository.create({
      ...userData,
      password: await hashPassword(userData?.password),
    });

    return this.save(user);
  }
}
