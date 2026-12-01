import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';

@Entity('appointment')
export class Appointment {
  @PrimaryGeneratedColumn() id: number;
  @Column() doctor_id: number;
  @Column() client_id: number;
  @Column({ type: 'timestamp' }) visit_at: Date;
  @Column({ default: 'booked' }) status: string;

  // Обратите внимание: НЕТ импорта Doctor и User. Используются строки 'Doctor' и 'User'
  @ManyToOne('Doctor', 'appointments')
  @JoinColumn({ name: 'doctor_id' })
  doctor: any;

  @ManyToOne('User', 'appointments')
  @JoinColumn({ name: 'client_id' })
  patient: any;
}