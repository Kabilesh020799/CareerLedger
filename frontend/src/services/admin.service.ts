import type { AdminUserDetailsRequest, AdminUserSummary, AdminUsersResponse } from '../types/admin'
import { api } from './api'

export const adminService = {
  async listUsers(page: number, search: string) {
    const response = await api.get<AdminUsersResponse>('/admin/users', {
      params: { page, pageSize: 25, search: search || undefined },
    })
    return response.data
  },

  async updateUser(userId: string, input: AdminUserDetailsRequest) {
    const response = await api.patch<AdminUserSummary>(`/admin/users/${encodeURIComponent(userId)}`, input)
    return response.data
  },

  async setGmailSyncAccess(userId: string, enabled: boolean) {
    const response = await api.put<AdminUserSummary>(`/admin/users/${encodeURIComponent(userId)}/gmail-sync`, { enabled })
    return response.data
  },

  async setPassword(userId: string, password: string) {
    await api.put(`/admin/users/${encodeURIComponent(userId)}/password`, { password })
  },
}
