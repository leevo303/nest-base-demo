import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptions } from '@nestjs/swagger';
import { Expose, ExposeOptions, Type } from 'class-transformer';

type Option = {
  apiOption?: ApiPropertyOptions;
  exposeOption?: ExposeOptions;
};

export function ExposeApi({ apiOption, exposeOption }: Option = {}) {
  if (apiOption?.type) {
    const type = apiOption.type;

    if (Array.isArray(type)) {
      apiOption.type = type[0];
    }

    return applyDecorators(
      ApiProperty(apiOption),
      Expose(exposeOption),
      Type(() => apiOption.type as never),
    );
  }

  return applyDecorators(ApiProperty(apiOption), Expose(exposeOption));
}
