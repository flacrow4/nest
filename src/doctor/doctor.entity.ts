import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';

@Entity('doctor')
export class Doctor {
  @PrimaryGeneratedColumn() id: number;
  @Column() firstname: string;
  @Column() lastname: string;
  @Column() specialization: string;
  @Column() cabinet: string;

  // НЕТ импорта Schedule и Appointment
  @OneToMany('Schedule', 'doctor')
  schedules: any[];

  @OneToMany('Appointment', 'doctor')
  appointments: any[];
}