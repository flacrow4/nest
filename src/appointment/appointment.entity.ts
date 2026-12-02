import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';

@Entity('appointment')
export class Appointment {
  @PrimaryGeneratedColumn() id: number;
  @Column() doctor_id: number;
  @Column() client_id: number;
  @Column({ type: 'timestamp' }) visit_at: Date;
  @Column({ default: 'booked' }) status: string;

  @Column({ type: 'int', nullable: true }) admin_user_id: number | null;
  @Column({ type: 'varchar', length: 30, default: 'pending' }) contact_status: string;
  @Column({ type: 'boolean', nullable: true, default: null }) client_confirmed: boolean | null;
  @Column({ type: 'text', nullable: true }) reschedule_reason: string | null;
  @Column({ type: 'text', nullable: true }) manager_note: string | null;

  @ManyToOne('Doctor', 'appointments')
  @JoinColumn({ name: 'doctor_id' })
  doctor: any;

  @ManyToOne('User', 'appointments')
  @JoinColumn({ name: 'client_id' })
  patient: any;

  @ManyToOne('AdminUser', 'appointments', { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'admin_user_id' })
  manager: any;
}