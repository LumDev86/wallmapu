import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '../../users/entities/user.entity';

export class GoogleLoginDto {
  @ApiProperty({
    description: 'Google ID Token obtenido del frontend',
    example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjU5MmU...',
  })
  @IsString()
  @IsNotEmpty()
  idToken: string;

  @ApiPropertyOptional({
    description: 'Rol del usuario (solo se usa al crear usuario nuevo)',
    enum: UserRole,
    example: UserRole.CLIENT,
  })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}
