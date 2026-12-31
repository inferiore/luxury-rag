import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
} from './auth.dto';
import {
  CreateUsuarioDto,
  UpdateUsuarioDto,
} from '../../usuarios/dto/usuario.dto';

const errors = async (cls: new () => object, plain: object) =>
  (await validate(plainToInstance(cls, plain))).map((e) => e.property).sort();

describe('DTOs de auth y usuarios', () => {
  it('LoginDto normaliza el email y exige contraseña', async () => {
    const dto = plainToInstance(LoginDto, {
      email: ' A@X.com ',
      password: 'x',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.email).toBe('a@x.com');
    expect(await errors(LoginDto, { email: 'no', password: '' })).toEqual([
      'email',
      'password',
    ]);
  });

  it('las contraseñas nuevas exigen mínimo 10 caracteres', async () => {
    expect(
      await errors(ChangePasswordDto, {
        currentPassword: 'a',
        newPassword: 'corta',
      }),
    ).toEqual(['newPassword']);
    expect(
      await errors(ResetPasswordDto, { token: 't', password: 'corta' }),
    ).toEqual(['password']);
    expect(
      await errors(ResetPasswordDto, {
        token: 't',
        password: 'suficientemente-larga',
      }),
    ).toEqual([]);
  });

  it('ForgotPasswordDto valida el email', async () => {
    expect(await errors(ForgotPasswordDto, { email: 'x' })).toEqual(['email']);
  });

  it('CreateUsuarioDto valida email, nombre, rol y contraseña', async () => {
    expect(
      await errors(CreateUsuarioDto, {
        email: 'x',
        nombre: ' ',
        rol: 'jefe',
        password: 'corta',
      }),
    ).toEqual(['email', 'nombre', 'password', 'rol']);
    expect(
      await errors(CreateUsuarioDto, {
        email: 'l@x.com',
        nombre: 'Luis',
        rol: 'asesor',
        password: 'clave-larga-123',
      }),
    ).toEqual([]);
  });

  it('UpdateUsuarioDto acepta vacío y valida los presentes', async () => {
    expect(await errors(UpdateUsuarioDto, {})).toEqual([]);
    expect(
      await errors(UpdateUsuarioDto, { rol: 'jefe', activo: 'si' }),
    ).toEqual(['activo', 'rol']);
  });
});
