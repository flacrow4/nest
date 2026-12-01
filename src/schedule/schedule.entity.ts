import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';

@Entity('schedule')
export class Schedule {
  @PrimaryGeneratedColumn() id: number;
  @Column() doctor_id: number;
  @Column({ type: 'timestamp' }) work_schedule: Date;

  // НЕТ импорта Doctor
  @ManyToOne('Doctor', 'schedules')
  @JoinColumn({ name: 'doctor_id' })
  doctor: any;
}