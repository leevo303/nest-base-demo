import { Column, Entity } from 'typeorm';

import { Gender, Role } from 'core/types/app.type';
import { BaseEntity } from 'core/entity/base.entity';

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}
@Entity('users')
export class User extends BaseEntity {
  @Column({ type: 'varchar', length: 50 })
  role: Role;

  @Column({ type: 'varchar', nullable: true })
  avatar: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', nullable: true })
  email: string;

  @Column({ type: 'varchar', nullable: true })
  gender: Gender;

  @Column({ type: 'date', nullable: true })
  birthDate: Date;

  @Column({ type: 'varchar', length: 255 })
  userName: string;

  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ default: UserStatus.ACTIVE, type: 'enum', enum: UserStatus })
  status?: UserStatus;
}
