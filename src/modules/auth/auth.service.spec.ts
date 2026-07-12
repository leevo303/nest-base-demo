import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { UserService } from 'modules/user/user.service';
import { hashPassword } from 'core/utils';
import { Role } from 'core/types/app.type';
import { UserStatus } from 'modules/user/entities/user.entity';
import { HttpException } from 'core/types/httpException.type';

describe('AuthService', () => {
  let service: AuthService;
  let userService: {
    findOne: jest.Mock;
    findOneBy: jest.Mock;
    update: jest.Mock;
  };
  let jwtService: { signAsync: jest.Mock; verifyAsync: jest.Mock };

  beforeEach(async () => {
    userService = {
      findOne: jest.fn(),
      findOneBy: jest.fn(),
      update: jest.fn(),
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-token'),
      verifyAsync: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('1h') },
        },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('login', () => {
    it('issues tokens when the password matches', async () => {
      const password = await hashPassword('correct-password');
      userService.findOne.mockResolvedValue({
        id: 'user-1',
        email: 'a@b.com',
        role: Role.ADMIN,
        password,
      });

      const result = await service.login({
        userName: 'admin',
        password: 'correct-password',
      });

      expect(result).toEqual({
        accessToken: 'signed-token',
        refreshToken: 'signed-token',
      });
    });

    it('throws when the password does not match', async () => {
      const password = await hashPassword('correct-password');
      userService.findOne.mockResolvedValue({
        id: 'user-1',
        password,
      });

      await expect(
        service.login({ userName: 'admin', password: 'wrong-password' }),
      ).rejects.toBeInstanceOf(HttpException);
    });

    it('throws when the user does not exist', async () => {
      userService.findOne.mockResolvedValue(null);

      await expect(
        service.login({ userName: 'nobody', password: 'whatever1' }),
      ).rejects.toBeInstanceOf(HttpException);
    });
  });

  describe('changePassword', () => {
    it('rejects when the current password is wrong', async () => {
      const password = await hashPassword('the-real-password');
      userService.findOneBy.mockResolvedValue({ id: 'user-1', password });

      await expect(
        service.changePassword('user-1', {
          currentPassword: 'not-it',
          newPassword: 'new-password-1',
        }),
      ).rejects.toBeInstanceOf(HttpException);
      expect(userService.update).not.toHaveBeenCalled();
    });

    it('re-hashes and saves the new password when the current one matches', async () => {
      const password = await hashPassword('the-real-password');
      userService.findOneBy.mockResolvedValue({ id: 'user-1', password });

      await service.changePassword('user-1', {
        currentPassword: 'the-real-password',
        newPassword: 'brand-new-password',
      });

      expect(userService.update).toHaveBeenCalledTimes(1);
      const [, updatedUser] = userService.update.mock.calls[0];
      expect(updatedUser.password).not.toBe(password);
      expect(updatedUser.password).not.toBe('brand-new-password');
    });
  });

  describe('refreshToken', () => {
    it('rejects an invalid/expired refresh token', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('invalid token'));

      await expect(
        service.refreshToken({ refreshToken: 'garbage' }),
      ).rejects.toBeInstanceOf(HttpException);
    });

    it('rejects an inactive user', async () => {
      jwtService.verifyAsync.mockResolvedValue({ id: 'user-1' });
      userService.findOne.mockResolvedValue({
        id: 'user-1',
        status: UserStatus.INACTIVE,
      });

      await expect(
        service.refreshToken({ refreshToken: 'valid-token' }),
      ).rejects.toBeInstanceOf(HttpException);
    });
  });
});
