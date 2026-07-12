import { HttpStatus, Injectable } from '@nestjs/common';
import {
  DeepPartial,
  FindManyOptions,
  FindOneOptions,
  InsertResult,
  ObjectId,
  ObjectLiteral,
  RemoveOptions,
  Repository,
  SaveOptions,
  UpdateResult,
} from 'typeorm';
import { FindOptionsWhere } from 'typeorm/find-options/FindOptionsWhere';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

import { HttpException } from 'core/types/httpException.type';
import { RootService } from './root.service';

@Injectable()
export class BaseService<Entity extends ObjectLiteral> extends RootService {
  private repository: Repository<Entity>;

  constructor(repository: Repository<Entity>) {
    super();
    this.repository = repository;
  }

  async findOne(options: FindOneOptions<Entity>): Promise<Entity | null> {
    return this.repository.findOne(options);
  }

  async findOneBy(
    findData: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
  ) {
    return this.repository.findOneBy(findData);
  }

  /** Same as findOneBy, but throws a 404 HttpException instead of returning null. */
  async findOneByOrFail(
    findData: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
    message?: string,
  ): Promise<Entity> {
    const entity = await this.findOneBy(findData);

    if (!entity) {
      throw new HttpException({ statusCode: HttpStatus.NOT_FOUND, message });
    }

    return entity;
  }

  async find(options?: FindManyOptions<Entity>) {
    return this.repository.find(options);
  }

  async findBy(
    findData: FindOptionsWhere<Entity> | FindOptionsWhere<Entity>[],
  ) {
    return this.repository.findBy(findData);
  }

  async findAndCount(options?: FindManyOptions<Entity>) {
    return this.repository.findAndCount(options);
  }

  async insert(
    entity: QueryDeepPartialEntity<Entity> | QueryDeepPartialEntity<Entity>[],
  ): Promise<InsertResult> {
    return this.repository.insert(entity);
  }

  async save(entity: DeepPartial<Entity>, options?: SaveOptions) {
    return this.repository.save(entity, options);
  }

  async remove(entity: Entity, options?: RemoveOptions): Promise<Entity> {
    return this.repository.remove(entity, options);
  }

  async removeMultiple(
    entities: Entity[],
    options?: RemoveOptions,
  ): Promise<Entity[]> {
    return this.repository.remove(entities, options);
  }

  async softRemove<T extends DeepPartial<Entity>>(
    entity: T,
    options?: SaveOptions,
  ): Promise<T & Entity> {
    return this.repository.softRemove(entity, options);
  }

  async update(
    criteria:
      | string
      | string[]
      | number
      | number[]
      | Date
      | Date[]
      | ObjectId
      | ObjectId[]
      | FindOptionsWhere<Entity>,
    partialEntity: QueryDeepPartialEntity<Entity>,
  ): Promise<UpdateResult> {
    return this.repository.update(criteria, partialEntity);
  }
}
