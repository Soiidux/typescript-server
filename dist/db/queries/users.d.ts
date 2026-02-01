import { type NewUser } from "../schema.js";
export declare function createUser(user: NewUser): Promise<{
    id: string;
    createdAt: Date;
    updatedAt: Date;
    email: string;
} | undefined>;
//# sourceMappingURL=users.d.ts.map