export const validateRegex = {
  loginId: /^$|^[a-zA-Z0-9._-]+$/,
  agencyNumber: /^$|^[a-zA-Z0-9._-]+$/,
  halfWidth:
    /^[\u0020-\u007E\uFF61-\uFF9F\uFFA0-\uFFDC\uFFE8-\uFFEE0-9a-zA-Z]*$/,
  fullWidth: /[^\u0020-\u007E\uFF61-\uFF9F\uFFA0-\uFFDC\uFFE8-\uFFEE0-9a-zA-Z]/,
  lowerCase: /^(?=.*[a-z])/,
  upperCase: /^(?=.*[A-Z])/,
  specialCharacter: /^(?=.*[!@#$%^&*()_+{}[\]:;<>,.?~\\|\-="'])/,
  halfSizeNumber: /^[0-9]+$/,
};
