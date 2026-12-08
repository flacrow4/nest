
import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

@Entity('appointment')
export class Appointment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  doctor_id: number;

  @Column()
  client_id: number;

  @Column({ type: 'timestamp' })
  visit_at: Date;

  @Column({ type: 'varchar', length: 50, default: 'booked' })
  status: string;

  @Column({ type: 'int', nullable: true })
  updated_by: number | null;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @ManyToOne('Doctor', 'appointments')
  @JoinColumn({ name: 'doctor_id' })
  doctor: any;

  @ManyToOne('User', 'appointments')
  @JoinColumn({ name: 'client_id' })
  patient: any;

  @ManyToOne('AdminUser', 'appointments', {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'updated_by' })
  updatedBy: any;
}
