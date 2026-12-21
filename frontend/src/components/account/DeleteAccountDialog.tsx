import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Dialog, Field, Input, List, Portal, Stack, Text } from '@chakra-ui/react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { useDeleteAccount } from '../../hooks/accountHooks'
import { deleteAccountSchema, type DeleteAccountInput } from '../../schemas/account.schema'
import { getApiErrorMessage } from '../../utils/apiError'

type DeleteAccountDialogProps = {
  open: boolean
  requiresPassword: boolean
  onClose: () => void
}

/** Confirms permanent account deletion with the account email and, for password accounts, the current password. */
export function DeleteAccountDialog({ open, requiresPassword, onClose }: DeleteAccountDialogProps) {
  const remove = useDeleteAccount()
  const navigate = useNavigate()
  const form = useForm<DeleteAccountInput>({ resolver: zodResolver(deleteAccountSchema), defaultValues: { email: '', password: '' } })

  const close = () => {
    form.reset()
    remove.reset?.()
    onClose()
  }
  const submit = (input: DeleteAccountInput) => remove.mutate(input, { onSuccess: () => navigate('/login', { replace: true }) })

  return (
    <Dialog.Root open={open} role="alertdialog" onOpenChange={(details) => { if (!details.open) close() }}>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content maxW="lg">
            <form onSubmit={form.handleSubmit(submit)} noValidate>
              <Dialog.Header><Dialog.Title>Delete your account?</Dialog.Title></Dialog.Header>
              <Dialog.Body>
                <Stack gap="4">
                  <Text color="fg.muted" fontSize="sm">This cannot be undone. Deleting your account permanently removes:</Text>
                  <List.Root color="fg.muted" fontSize="sm" gap="1" ps="5">
                    <List.Item>Applications, timelines, and reminders</List.Item>
                    <List.Item>Resumes and cover letters</List.Item>
                    <List.Item>Gmail, calendar, and extension connections</List.Item>
                    <List.Item>Your sign-in access on every device</List.Item>
                  </List.Root>
                  <Field.Root invalid={Boolean(form.formState.errors.email)} required>
                    <Field.Label>Type your email to confirm</Field.Label>
                    <Input {...form.register('email')} autoComplete="off" />
                    <Field.ErrorText>{form.formState.errors.email?.message}</Field.ErrorText>
                  </Field.Root>
                  {requiresPassword && (
                    <Field.Root invalid={Boolean(form.formState.errors.password)} required>
                      <Field.Label>Current password</Field.Label>
                      <Input {...form.register('password')} type="password" autoComplete="current-password" />
                      <Field.ErrorText>{form.formState.errors.password?.message}</Field.ErrorText>
                    </Field.Root>
                  )}
                  {remove.isError && (
                    <Alert.Root role="alert" status="error"><Alert.Indicator /><Alert.Content><Alert.Description>{getApiErrorMessage(remove.error, 'Account confirmation failed.')}</Alert.Description></Alert.Content></Alert.Root>
                  )}
                </Stack>
              </Dialog.Body>
              <Dialog.Footer>
                <Button type="button" variant="outline" onClick={close}>Keep my account</Button>
                <Button colorPalette="red" loading={remove.isPending} type="submit">Permanently delete account</Button>
              </Dialog.Footer>
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
