export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  isDemo: boolean;
  permissions: string[];
}

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  roleId: string;
  role: {
    id: string;
    name: string;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface RoleSummary {
  id: string;
  name: string;
  description: string | null;
  userCount: number;
  permissions: string[];
}
