'use strict';
/**
 * AuthService Unit Tests (PostgreSQL)
 */
const { ConflictException, UnauthorizedException, BadRequestException } = require('@nestjs/common');
const { JwtService } = require('@nestjs/jwt');
const { AuthService } = require('./auth.service');
const { UsersService } = require('../users/users.service');
const { UsersRepository } = require('../users/users.repository');
const testDatabase = require('../../test/database');
jest.setTimeout(30000);

describe('AuthService', () => {
  let authService;
  let usersService;
  let jwtService;

  let store;
  beforeAll(async () => {
    store = await testDatabase();
  });
  afterAll(async () => {
    await store?.onModuleDestroy();
  });
  beforeEach(async () => {
    await store.users.deleteMany();
    const repo = new UsersRepository(store);
    usersService = new UsersService(repo, store);
    jwtService = new JwtService({ secret: 'test-jwt-secret', signOptions: { expiresIn: '1h' } });
    authService = new AuthService(usersService, jwtService, { sendWelcome: jest.fn() });
  });

  it('registers a new member, hashes password, and returns JWT', async () => {
    const res = await authService.register({
      fullName: 'Evelyn Sterling',
      email: 'evelyn@example.com',
      password: 'Password123!',
    });

    expect(res.accessToken).toBeDefined();
    expect(res.user.email).toBe('evelyn@example.com');
    expect(res.user.role).toBe('member');
    expect(res.user.passwordHash).toBeUndefined();

    const decoded = jwtService.verify(res.accessToken);
    expect(decoded.sub).toBe(res.user.id);
    expect(decoded.role).toBe('member');
  });

  it('rejects duplicate email registration', async () => {
    await authService.register({
      fullName: 'Evelyn Sterling',
      email: 'evelyn@example.com',
      password: 'Password123!',
    });

    await expect(
      authService.register({
        fullName: 'Evelyn Duplicate',
        email: 'evelyn@example.com',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('keeps email unique across simultaneous registrations', async () => {
    const registration = {
      fullName: 'Evelyn Sterling',
      email: 'evelyn@example.com',
      password: 'Password123!',
    };
    const results = await Promise.allSettled([
      authService.register(registration),
      authService.register({ ...registration, email: 'EVELYN@example.com' }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected.reason).toBeInstanceOf(ConflictException);
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    await authService.register({
      fullName: 'Evelyn Sterling',
      email: 'evelyn@example.com',
      password: 'Password123!',
    });

    const loginRes = await authService.login({
      email: 'evelyn@example.com',
      password: 'Password123!',
    });
    expect(loginRes.accessToken).toBeDefined();
    expect(loginRes.user.email).toBe('evelyn@example.com');

    await expect(
      authService.login({
        email: 'evelyn@example.com',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('changes password and rejects incorrect current password or same password', async () => {
    const { user } = await authService.register({
      fullName: 'Evelyn Sterling',
      email: 'evelyn@example.com',
      password: 'Password123!',
    });

    await expect(
      authService.changePassword(user.id, {
        currentPassword: 'WrongPassword!',
        newPassword: 'NewPassword456!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      authService.changePassword(user.id, {
        currentPassword: 'Password123!',
        newPassword: 'Password123!',
      }),
    ).rejects.toThrow(BadRequestException);

    const changeRes = await authService.changePassword(user.id, {
      currentPassword: 'Password123!',
      newPassword: 'NewPassword456!',
    });
    expect(changeRes.message).toBe('Password updated successfully.');

    const loginNew = await authService.login({
      email: 'evelyn@example.com',
      password: 'NewPassword456!',
    });
    expect(loginNew.accessToken).toBeDefined();
  });
});
