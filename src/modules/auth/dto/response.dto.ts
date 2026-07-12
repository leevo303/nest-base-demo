import { ExposeApi } from 'core/decorator/customApiProperty.decorator';

export class LoginResponseDTO {
  @ExposeApi()
  refreshToken: string;

  @ExposeApi()
  accessToken: string;
}
