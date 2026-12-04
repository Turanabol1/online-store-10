import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class DispatchBatchDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  readonly batchId: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  readonly status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  readonly destination?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  readonly truck?: string;
}
