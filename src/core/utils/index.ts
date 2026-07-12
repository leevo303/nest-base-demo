import * as bcrypt from 'bcrypt';

type EnumValueKeyMap<T> = {
  [key: string]: T;
};

export function getKeyByValue<T>(
  enumObj: EnumValueKeyMap<T>,
  value: T,
): string | undefined {
  const foundKey = Object.keys(enumObj).find((key) => enumObj[key] === value);

  return foundKey;
}

export const toNumber = (
  anyValue: unknown,
  defaultValue?: number,
  isDefaultValueMinimum = true,
) => {
  let value = Number(anyValue);

  value = isNaN(value) ? defaultValue || 0 : value;

  if (typeof defaultValue === 'number' && isDefaultValueMinimum) {
    if (value < defaultValue) {
      value = defaultValue;
    }
  }

  return value;
};

const BCRYPT_SALT_ROUNDS = 10;

export const hashPassword = (plainPassword: string): Promise<string> => {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
};

export const comparePassword = (
  plainPassword: string,
  hashedPassword: string,
): Promise<boolean> => {
  return bcrypt.compare(plainPassword, hashedPassword);
};
