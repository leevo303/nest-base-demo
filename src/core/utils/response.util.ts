import { HttpStatus } from '@nestjs/common';

import { APIResponseBase } from 'core/types/response.type';

export const buildSuccessResponse = <T>(
  dataResponse: APIResponseBase<T>,
): any => {
  const dataResponseCus: APIResponseBase<T> = {
    success: true,
    statusCode: dataResponse?.statusCode || HttpStatus.OK,
    messageCode: dataResponse?.messageCode,
    messageErrors: dataResponse?.messageErrors,
    data: dataResponse?.data,
  };

  if (dataResponse instanceof APIResponseBase) {
    dataResponseCus.data = dataResponse?.data || null;
  } else {
    dataResponseCus.data = dataResponse || null;
  }

  return dataResponseCus;
};

export const buildFailResponse = <T>(dataResponse: APIResponseBase<T>): any => {
  const dataResponseCus: APIResponseBase<T> = {
    success: false,
    messageCode: dataResponse?.messageCode,
    message: dataResponse?.message || '',
    statusCode: dataResponse?.statusCode || HttpStatus.BAD_REQUEST,
    messageErrors: dataResponse?.messageErrors,
    data: dataResponse?.data || null,
  };

  return dataResponseCus;
};

export function assignDataToInstance<T>(data: T, instance: T) {
  const keys = Object.keys(data || {});
  keys.forEach((key) => {
    instance[key] = data[key];
  });
}

export const assignDataToPureInstance = <T>(data: unknown, instance: T): T => {
  if (!data || typeof data !== 'object') {
    return instance;
  }

  const keys = Object.keys(data || {});
  const classProperties = Object.getOwnPropertyNames(instance);
  keys.forEach((key: string) => {
    if (classProperties.includes(key)) {
      instance[key] = data[key];
    }
  });

  return instance;
};
