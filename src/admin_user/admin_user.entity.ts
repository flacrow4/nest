import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';

@Entity('admin_user')
export class AdminUser {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 255 }) firstname: string;
  @Column({ length: 255 }) lastname: string;

  @OneToMany('Appointment', 'manager')
  appointments: any[];
}