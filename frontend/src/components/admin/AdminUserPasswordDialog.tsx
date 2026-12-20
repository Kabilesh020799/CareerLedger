import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Dialog, Field, Input, Portal, Stack, Text } from '@chakra-ui/react'
import { useForm } from 'react-hook-form'
import { useSetAdminUserPassword } from '../../hooks/useAdminUserMutations'
import { adminPasswordSchema, type AdminPasswordInput } from '../../schemas/admin.schema'
import type { AdminUserSummary } from '../../types/admin'
import { getApiErrorMessage } from '../../utils/apiError'

/** Lets an administrator replace a user's password without viewing the previous one. */
export function AdminUserPasswordDialog({ user, onClose }: { user: AdminUserSummary; onClose: () => void }) {
  const setPassword = useSetAdminUserPassword()
  const form = useForm<AdminPasswordInput>({
    resolver: zodResolver(adminPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const submit = (input: AdminPasswordInput) => {
    setPassword.mutate({ userId: user.id, password: input.password }, { onSuccess: onClose })
  }

  return <Dialog.Root open onOpenChange={(details) => { if (!details.open) onClose() }}>
    <Portal>
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content maxW="lg">
          <form noValidate onSubmit={form.handleSubmit(submit)}>
            <Dialog.Header><Dialog.Title>Set password</Dialog.Title></Dialog.Header>
            <Dialog.Body>
              <Stack gap="4">
                <Text color="fg.muted" fontSize="sm">Set a new password for {user.email}. They will be signed out of existing sessions and must use the new password next time they sign in.</Text>
                <Field.Root invalid={Boolean(form.formState.errors.password)} required>
                  <Field.Label>New password</Field.Label>
                  <Input autoFocus type="password" autoComplete="new-password" {...form.register('password')} />
                  <Field.HelperText>At least 12 characters with uppercase, lowercase, and a number.</Field.HelperText>
                  <Field.ErrorText>{form.formState.errors.password?.message}</Field.ErrorText>
                </Field.Root>
                <Field.Root invalid={Boolean(form.formState.errors.confirmPassword)} required>
                  <Field.Label>Confirm new password</Field.Label>
                  <Input type="password" autoComplete="new-password" {...form.register('confirmPassword')} />
                  <Field.ErrorText>{form.formState.errors.confirmPassword?.message}</Field.ErrorText>
                </Field.Root>
                {setPassword.isError && <Alert.Root status="error"><Alert.Indicator /><Alert.Content><Alert.Title>Unable to set password</Alert.Title><Alert.Description>{getApiErrorMessage(setPassword.error, 'Please try again.')}</Alert.Description></Alert.Content></Alert.Root>}
              </Stack>
            </Dialog.Body>
            <Dialog.Footer>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" colorPalette="brand" loading={setPassword.isPending}>Set password</Button>
            </Dialog.Footer>
          </form>
        </Dialog.Content>
      </Dialog.Positioner>
    </Portal>
  </Dialog.Root>
}
