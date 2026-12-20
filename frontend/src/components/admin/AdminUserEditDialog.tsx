import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Dialog, Field, Input, Portal, Stack } from '@chakra-ui/react'
import { useForm } from 'react-hook-form'
import { useUpdateAdminUser } from '../../hooks/useAdminUserMutations'
import { adminUserDetailsSchema, type AdminUserDetailsInput } from '../../schemas/admin.schema'
import type { AdminUserSummary } from '../../types/admin'
import { getApiErrorMessage } from '../../utils/apiError'

/** Lets an administrator correct a user's name, username, and email. */
export function AdminUserEditDialog({ user, onClose }: { user: AdminUserSummary; onClose: () => void }) {
  const update = useUpdateAdminUser()
  const form = useForm<AdminUserDetailsInput>({
    resolver: zodResolver(adminUserDetailsSchema),
    defaultValues: { name: user.name ?? '', username: user.username ?? '', email: user.email },
  })

  const submit = (input: AdminUserDetailsInput) => {
    update.mutate({ userId: user.id, input }, { onSuccess: onClose })
  }

  return <Dialog.Root open onOpenChange={(details) => { if (!details.open) onClose() }}>
    <Portal>
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content maxW="lg">
          <form noValidate onSubmit={form.handleSubmit(submit)}>
            <Dialog.Header><Dialog.Title>Edit user details</Dialog.Title></Dialog.Header>
            <Dialog.Body>
              <Stack gap="4">
                <Field.Root invalid={Boolean(form.formState.errors.name)} required>
                  <Field.Label>Name</Field.Label>
                  <Input autoFocus autoComplete="off" {...form.register('name')} />
                  <Field.ErrorText>{form.formState.errors.name?.message}</Field.ErrorText>
                </Field.Root>
                <Field.Root invalid={Boolean(form.formState.errors.username)}>
                  <Field.Label>Username</Field.Label>
                  <Input autoComplete="off" {...form.register('username')} />
                  <Field.HelperText>Leave empty for accounts that sign in only with Google.</Field.HelperText>
                  <Field.ErrorText>{form.formState.errors.username?.message}</Field.ErrorText>
                </Field.Root>
                <Field.Root invalid={Boolean(form.formState.errors.email)} required>
                  <Field.Label>Email</Field.Label>
                  <Input type="email" autoComplete="off" {...form.register('email')} />
                  <Field.ErrorText>{form.formState.errors.email?.message}</Field.ErrorText>
                </Field.Root>
                {update.isError && <Alert.Root status="error"><Alert.Indicator /><Alert.Content><Alert.Title>Unable to save changes</Alert.Title><Alert.Description>{getApiErrorMessage(update.error, 'Please check the details and try again.')}</Alert.Description></Alert.Content></Alert.Root>}
              </Stack>
            </Dialog.Body>
            <Dialog.Footer>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" colorPalette="brand" loading={update.isPending}>Save details</Button>
            </Dialog.Footer>
          </form>
        </Dialog.Content>
      </Dialog.Positioner>
    </Portal>
  </Dialog.Root>
}
