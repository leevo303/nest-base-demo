import type { Type } from '@nestjs/common';
import { applyDecorators } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiResponseOptions,
  getSchemaPath,
} from '@nestjs/swagger';
import {
  ReferenceObject,
  SchemaObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { getKeyByValue } from 'core/utils';
import { Role } from 'core/types/app.type';
import { APIResponseBase, PaginationMetaData } from 'core/types/response.type';

export function ApiBaseOkResponse<T extends Type>(options: {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
  type?: T | Function;
  description?: string;
  hasPagination?: boolean;
  isArray?: boolean;
  roles?: Role[];
  messageCodeRemark?: string;
}): MethodDecorator {
  options.type = options?.type || (() => void 0);
  let data: ReferenceObject | SchemaObject = {
    $ref: getSchemaPath(options?.type),
  };

  if (options.hasPagination) {
    data = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: { $ref: getSchemaPath(options.type) },
        },
        pagination: { $ref: getSchemaPath(PaginationMetaData) },
      },
    };
  }

  if (options.isArray) {
    data = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: { $ref: getSchemaPath(options.type) },
        },
      },
    };
  }

  const apiOkOptions: ApiResponseOptions = {
    schema: {
      description: options.messageCodeRemark,
      allOf: [
        { $ref: getSchemaPath(APIResponseBase) },
        {
          properties: {
            statusCode: {
              type: 'number',
            },
            messageCode: {
              type: 'number',
            },
            messageErrors: {
              type: 'object',
              properties: {
                description: {
                  type: 'string',
                },
              },
              example: {
                fieldName: 'errorCode',
              },
            },
            data,
            success: {
              type: 'boolean',
            },
          },
        },
      ],
    },
  };

  let summary = options.description;
  if (options.roles?.length) {
    const roleName = options.roles
      .map((role) => getKeyByValue(Role, role))
      .join(', ');
    summary = `[${roleName}] ${summary} `;
  }

  return applyDecorators(
    ApiExtraModels(APIResponseBase),
    ApiExtraModels(PaginationMetaData),
    ApiExtraModels(options.type),
    ApiOkResponse(apiOkOptions),
    ApiOperation({ summary }),
  );
}
