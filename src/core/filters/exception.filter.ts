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

/**
 * class-validator nests constraint violations under `children` for
 * @ValidateNested() properties (e.g. an array of DTOs) instead of putting
 * them on `constraints` directly. Flattens the whole tree into
 * `{ "entries[0].sets[0].weight": "isPositive" }`-style paths so nested DTOs
 * (bulk endpoints) get real messageErrors instead of an empty object.
 */
function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): Record<string, string> {
  const result: Record<string, string> = {};

  for (const error of errors) {
    const isArrayIndex = /^\d+$/.test(error.property);
    const path = !parentPath
      ? error.property
      : isArrayIndex
        ? `${parentPath}[${error.property}]`
        : `${parentPath}.${error.property}`;

    if (error.constraints) {
      const validateKey = Object.keys(error.constraints)[0];
      if (validateKey) {
        result[path] = validateKey;
      }
    }

    if (error.children?.length) {
      Object.assign(result, flattenValidationErrors(error.children, path));
    }
  }

  return result;
}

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
      const errorsValidations: { [key: string]: string } = Array.isArray(
        data.message,
      )
        ? flattenValidationErrors(data.message)
        : {};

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
