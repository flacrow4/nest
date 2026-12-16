import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';

@Entity('doctor')
export class Doctor {
  @PrimaryGeneratedColumn() id: number;
  @Column() firstname: string;
  @Column() lastname: string;
  @Column() specialization: string;
  @Column() cabinet: string;

  @OneToMany('Schedule', 'doctor')
  schedules: any[];

  @OneToMany('Appointment', 'doctor')
  appointments: any[];
}