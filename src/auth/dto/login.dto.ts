import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Некоректна адреса електронної пошти' })
  @MaxLength(150)
  readonly email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(72)
  readonly password: string;
}
