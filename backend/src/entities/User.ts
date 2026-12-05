import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from "typeorm";
import { VacationRequest } from "./VacationRequest";

export type UserRole = "REQUESTER" | "VALIDATOR";

@Entity({ name: "users" })
export class User {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 120 })
  name: string;

  @Column({ type: "varchar", length: 255, unique: true })
  email: string;

  @Column({ type: "varchar", length: 255 })
  passwordHash: string;

  @Column({ type: "varchar", length: 20 })
  role: UserRole;

  @Column({ type: "int", default: 20 })
  annualAllowanceDays: number;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt: Date;

  @OneToMany(() => VacationRequest, (request) => request.user)
  vacationRequests: VacationRequest[];
}

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  annualAllowanceDays: number;
  createdAt: string;
};

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    annualAllowanceDays: user.annualAllowanceDays,
    createdAt: user.createdAt.toISOString(),
  };
}
