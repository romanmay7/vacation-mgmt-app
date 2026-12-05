import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { User } from "./User";

export type VacationStatus = "PENDING" | "APPROVED" | "REJECTED";

@Entity({ name: "vacation_requests" })
export class VacationRequest {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => User, (user) => user.vacationRequests, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: User;

  @Column({ type: "date" })
  startDate: string;

  @Column({ type: "date" })
  endDate: string;

  @Column({ type: "text", nullable: true })
  reason: string | null;

  @Column({ type: "varchar", length: 20, default: "PENDING" })
  status: VacationStatus;

  @Column({ type: "text", nullable: true })
  validatorComment: string | null;

  @Column({ type: "uuid", nullable: true })
  reviewedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "reviewedById" })
  reviewedBy: User | null;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt: Date;
}
