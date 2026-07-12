import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  HttpException as RootHttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import { ValidationError } from 'class-validator';
import { buildFailResponse } from 'core/utils/response.util';
import { HttpException } from 'core/types/httpException.type';
import { APIResponseBase } from 'core/types/response.type';
import { Response } from 'express';

import { logger } from '../logger/index.logger';

@Injectable()
@Catch()
export class ExceptionFilter extends BaseExceptionFilter {
  constructor(httpAdapterHost: HttpAdapterHost) {
    super(httpAdapterHost.httpAdapter);
  }

  doNotReport(): Array<any> {
    return [NotFoundException, UnauthorizedException];
  }

  catch(error: RootHttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const errorResponse = error?.getResponse?.();

    if (error instanceof BadRequestException) {
      const newError = error as BadRequestException;
      const data = newError.getResponse() as { message: ValidationError[] };
      const errorsValidations: { [key: string]: string } = {};

      if (Array.isArray(data.message)) {
        data.message.forEach((item) => {
          if (typeof item.constraints !== 'object') {
            return;
          }

          const validateKey = Object.keys(item.constraints)[0];

          if (validateKey && item.property) {
            errorsValidations[item.property] = validateKey;
          }
        });
      }

      logger.warn(
        `StatusCode : ${HttpStatus.BAD_REQUEST}, Message: ${newError.message}, Error : ${JSON.stringify(errorsValidations)}`,
      );

      return response.status(HttpStatus.BAD_REQUEST).send(
        buildFailResponse(
          new APIResponseBase({
            statusCode: HttpStatus.BAD_REQUEST,
            messageErrors: errorsValidations,
          }),
        ),
      );
    }

    if (!errorResponse && !(error instanceof HttpException)) {
      const newError = error as Error;
      if (!(newError as any).response) {
        logger.error(
          `StatusCode : ${HttpStatus.INTERNAL_SERVER_ERROR}, Message : ${newError.message}, Error: ${JSON.stringify(newError.stack)}`,
        );

        return response.status(HttpStatus.INTERNAL_SERVER_ERROR).send(
          buildFailResponse(
            new APIResponseBase({
              statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
              message:
                process.env.NODE_ENV == 'development' ? error?.message : '',
            }),
          ),
        );
      }
    }

    const newError = error as HttpException<unknown>;

    const StatusCode =
      newError.statusCode || newError.getStatus() || HttpStatus.BAD_REQUEST;

    logger.warn(
      `StatusCode : ${StatusCode}, Message : ${newError.message}, Error: ${JSON.stringify(newError)}`,
    );

    return response.status(StatusCode).send(
      buildFailResponse(
        new APIResponseBase({
          statusCode: StatusCode,
          ...newError,
        }),
      ),
    );
  }
}
