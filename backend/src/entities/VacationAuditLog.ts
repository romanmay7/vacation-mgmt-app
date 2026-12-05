import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { User } from "./User";
import { VacationRequest } from "./VacationRequest";

export type VacationAuditAction = "CREATED" | "UPDATED" | "APPROVED" | "REJECTED";

@Entity({ name: "vacation_audit_logs" })
export class VacationAuditLog {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid" })
  vacationRequestId: string;

  @ManyToOne(() => VacationRequest, { onDelete: "CASCADE" })
  @JoinColumn({ name: "vacationRequestId" })
  vacationRequest: VacationRequest;

  @Column({ type: "uuid" })
  actorId: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "actorId" })
  actor: User;

  @Column({ type: "varchar", length: 20 })
  action: VacationAuditAction;

  @Column({ type: "text", nullable: true })
  note: string | null;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt: Date;
}
