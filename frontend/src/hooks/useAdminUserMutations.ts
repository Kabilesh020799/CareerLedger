import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useFeedback } from '../components/ui/feedback-context'
import { adminService } from '../services/admin.service'
import type { AdminUserDetailsRequest } from '../types/admin'

/** Saves an administrator edit to a user's identity fields and refreshes the account list. */
export function useUpdateAdminUser() {
  const queryClient = useQueryClient()
  const feedback = useFeedback()
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: AdminUserDetailsRequest }) =>
      adminService.updateUser(userId, input),
    onSuccess: (user) => {
      feedback.show('User details updated', { description: user.email })
      return queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
    },
  })
}

/** Grants or removes Gmail sync for a user's account and refreshes the account list. */
export function useSetAdminGmailSync() {
  const queryClient = useQueryClient()
  const feedback = useFeedback()
  return useMutation({
    mutationFn: ({ userId, enabled }: { userId: string; enabled: boolean }) =>
      adminService.setGmailSyncAccess(userId, enabled),
    onSuccess: (user) => {
      feedback.show(user.gmailSyncEnabled ? 'Email sync enabled' : 'Email sync disabled', { description: user.email })
      return queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
    },
  })
}

/** Replaces a user's password; the server signs that user out of existing sessions. */
export function useSetAdminUserPassword() {
  const feedback = useFeedback()
  return useMutation({
    mutationFn: ({ userId, password }: { userId: string; password: string }) =>
      adminService.setPassword(userId, password),
    onSuccess: () => feedback.show('Password updated', { description: 'The user has been signed out of existing sessions.' }),
  })
}
