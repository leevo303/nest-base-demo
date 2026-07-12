import { registerDecorator } from 'class-validator';
import { validateRegex } from 'core/constants/regex.constants';
import { sum } from 'lodash';

export function Password() {
  return function (object: any, propertyName: string) {
    registerDecorator({
      name: 'invalidPassword',
      target: object.constructor,
      propertyName: propertyName,
      validator: {
        validate(value: string) {
          const hasLowerCaseCharacter = validateRegex.lowerCase.test(value)
            ? 1
            : 0;
          const hasUpperCaseCharacter = validateRegex.upperCase.test(value)
            ? 1
            : 0;
          const hasNumber = /^(?=.*\d)/.test(value) ? 1 : 0;
          const hasSpecialCharacter = validateRegex.specialCharacter.test(value)
            ? 1
            : 0;
          const hasFullWidthCharacter = validateRegex.fullWidth.test(value);

          return (
            sum([
              hasLowerCaseCharacter,
              hasUpperCaseCharacter,
              hasNumber,
              hasSpecialCharacter,
            ]) >= 3 && !hasFullWidthCharacter
          );
        },
      },
    });
  };
}
