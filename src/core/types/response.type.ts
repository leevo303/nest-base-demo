import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MessageCode } from 'core/constants/message.code';
import { ExposeApi } from 'core/decorator/customApiProperty.decorator';
import { assignDataToInstance } from 'core/utils/response.util';

export interface IDataError {
  errors?: any;
  [key: string]: any;
}

export type ExecuteReturnType<T, DefinedType> = DefinedType extends undefined
  ? T
  : DefinedType;

export class APIResponseBase<T> {
  @ApiPropertyOptional()
  statusCode?: number;

  @ApiPropertyOptional()
  messageCode?: MessageCode;

  @ApiPropertyOptional()
  message?: string;

  @ApiPropertyOptional()
  messageErrors?: Partial<Record<keyof T, string>>;

  @ApiPropertyOptional({ type: Object })
  data?: T | null;

  @ApiProperty()
  success?: boolean;

  constructor(data?: Partial<APIResponseBase<T>>) {
    assignDataToInstance(data, this);
  }
}

export class PaginationMetaData {
  @ExposeApi()
  page?: number;

  @ExposeApi()
  perPage?: number;

  @ExposeApi()
  total?: number;

  constructor(data?: Partial<PaginationMetaData>) {
    assignDataToInstance(data, this);
  }
}

export class Pagination<T> {
  items: T[] = [];

  @ExposeApi({ apiOption: { type: PaginationMetaData } })
  pagination?: PaginationMetaData = new PaginationMetaData({
    page: 1,
    perPage: 10,
    total: 0,
  });
}
