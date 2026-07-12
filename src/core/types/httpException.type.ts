import { HttpException as RootHttpException, HttpStatus } from '@nestjs/common';
import { assignDataToInstance } from 'core/utils/response.util';

import { APIResponseBase } from './response.type';
import { MessageCode } from 'core/constants/message.code';

export class HttpException<T> extends RootHttpException {
  public statusCode?: number;
  public message: string;
  public messageCode?: MessageCode;
  messageErrors?: Partial<Record<keyof T, string>>;
  public data?: T | null;

  constructor(dataResponse?: Omit<APIResponseBase<T>, 'success'>) {
    super(
      dataResponse?.messageCode?.toString?.() || '',
      HttpStatus.BAD_REQUEST,
    );
    assignDataToInstance(dataResponse, this);
  }
}
