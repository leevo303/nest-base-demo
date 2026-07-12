import { Injectable } from '@nestjs/common';
import { HttpException } from 'core/types/httpException.type';
import { APIResponseBase } from 'core/types/response.type';

@Injectable()
export class RootService {
  public response<T>(dataResponse?: APIResponseBase<T>): any {
    throw new HttpException<T>(dataResponse);
  }
  public failResponse<T>(dataResponse?: APIResponseBase<T>) {
    throw new HttpException<T>(dataResponse);
  }
}
