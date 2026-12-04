import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Некоректна адреса електронної пошти' })
  @MaxLength(150)
  readonly email: string;

  @IsString()
  @MinLength(6, { message: 'Пароль має містити щонайменше 6 символів' })
  @MaxLength(72, { message: 'Пароль не може перевищувати 72 символи' })
  readonly password: string;
}
