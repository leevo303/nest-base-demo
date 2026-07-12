import { UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { plainToClass } from 'class-transformer';
import { PaginationRequestDto } from 'core/types/pagination.type';
import { HttpException } from 'core/types/httpException.type';
import { APIResponseBase } from 'core/types/response.type';

import { TransformInterceptor } from '../interceptor/transform.interceptor';

type DTO<T> = new () => T;

@UseInterceptors(TransformInterceptor)
@ApiBearerAuth('x-access-token')
export class BaseController {
  public successResponse<T>(
    dataResponse?: APIResponseBase<T>,
    dataResponseClass?: DTO<T | unknown>,
  ): APIResponseBase<T> {
    const dataResponseIns = new APIResponseBase<T>(dataResponse);
    if (dataResponse?.data && dataResponseClass) {
      const dataPrase = plainToClass(dataResponseClass, dataResponse?.data, {
        excludeExtraneousValues: true,
        exposeDefaultValues: true,
      });
      dataResponseIns.data = dataPrase as T;
    }

    return dataResponseIns;
  }

  public failResponse<T>(dataResponse?: APIResponseBase<T>) {
    throw new HttpException<T>(dataResponse);
  }

  /** Wraps a { result, total } service response into the { items, pagination } shape. */
  public paginatedResponse<T>(
    { result, total }: { result: T[]; total: number },
    { page = 1, perPage = 10 }: PaginationRequestDto,
    dataResponseClass: DTO<unknown>,
  ) {
    return this.successResponse(
      { data: { items: result, pagination: { page, perPage, total } } },
      dataResponseClass,
    );
  }
}
