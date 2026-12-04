import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DEFAULT_ROLE, Role } from '../enums/role.enum.js';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  email: string;

  // select: false — хеш пароля не потрапляє у звичайні вибірки та відповіді API
  @Column({ type: 'varchar', length: 255, select: false })
  passwordHash: string;

  @Column({ type: 'enum', enum: Role, default: DEFAULT_ROLE })
  role: Role;

  // Значення використовується на рівні 3 для ротації refresh-токенів
  @Column({ type: 'varchar', length: 255, nullable: true, select: false })
  hashedRefreshToken: string | null;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp with time zone' })
  updatedAt: Date;
}
