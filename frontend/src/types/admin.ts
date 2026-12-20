export interface AdminUserSummary {
  id: string
  username: string | null
  email: string
  name: string | null
  emailVerifiedAt: string | null
  createdAt: string
  authMethods: { password: boolean; google: boolean }
  applicationCount: number
  workspaceCount: number
  gmailSyncEnabled: boolean
}

export interface AdminUsersResponse {
  summary: {
    totalUsers: number
    verifiedUsers: number
    passwordUsers: number
    googleUsers: number
  }
  users: AdminUserSummary[]
  pagination: {
    page: number
    pageSize: number
    totalItems: number
    totalPages: number
  }
}

/** Identity fields an administrator may change on another account. An empty username clears it. */
export interface AdminUserDetailsRequest {
  name: string
  username: string
  email: string
}
