import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Badge, Button, Field, Flex, Grid, Heading, HStack, Input, Separator, Stack, Text } from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { DeleteAccountDialog } from '../components/account/DeleteAccountDialog'
import { ProfileIdentityCard } from '../components/account/ProfileIdentityCard'
import { ProfileSnapshotPanel } from '../components/account/ProfileSnapshotPanel'
import { useFeedback } from '../components/ui/feedback-context'
import { LoadingSkeleton } from '../components/ui/LoadingSkeleton'
import { PageHeader } from '../components/ui/PageHeader'
import { SettingsTabs } from '../components/ui/SettingsTabs'
import { useAccountProfile, useResendEmailVerification, useUpdateProfile } from '../hooks/accountHooks'
import { profileSchema, type ProfileInput } from '../schemas/account.schema'
import type { AccountProfile } from '../types/account'
import { getApiErrorMessage } from '../utils/apiError'

const displayNameMaxLength = 80

/** Lets an authenticated user review their identity, update their display name, verify email, and delete their account. */
export function ProfilePage() {
  const profile = useAccountProfile()
  const resend = useResendEmailVerification()
  const [deleteOpen, setDeleteOpen] = useState(false)

  if (profile.isPending) return <LoadingSkeleton label="Loading profile" />
  if (profile.isError || !profile.data) return <Alert.Root status="error"><Alert.Indicator /><Alert.Content><Alert.Title>Unable to load your profile</Alert.Title><Alert.Description>Refresh the page to try again.</Alert.Description></Alert.Content></Alert.Root>

  const account = profile.data
  return <Stack gap="8">
    <PageHeader eyebrow="Settings" title="Profile" description="Manage your account identity, verification, and data." />
    <SettingsTabs />
    <ProfileIdentityCard profile={account} />
    {!account.emailVerified && <Alert.Root status="warning" borderRadius="lg"><Alert.Indicator /><Alert.Content><Alert.Title>Email not verified</Alert.Title><Alert.Description>{resend.isSuccess ? 'A fresh verification link has been sent.' : account.emailDeliveryAvailable ? 'Verify your email to keep account recovery available.' : 'Email delivery is not configured, so verification is currently unavailable.'}</Alert.Description></Alert.Content>{account.emailDeliveryAvailable && <Button alignSelf="center" loading={resend.isPending} size="sm" variant="outline" onClick={() => resend.mutate(account.email)}>Resend verification</Button>}</Alert.Root>}
    <Grid alignItems="start" gap="6" templateColumns={{ base: '1fr', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }}>
      <Stack gap="6">
        <PersonalDetailsPanel profile={account} />
        <SignInPanel profile={account} />
      </Stack>
      <Stack gap="6">
        <ProfileSnapshotPanel />
        <Stack as="section" aria-labelledby="danger-zone-heading" align="start" bg="bg.panel" borderColor="red.muted" borderRadius="xl" borderWidth="1px" gap="4" p={{ base: '5', md: '7' }}>
          <Stack gap="1">
            <Heading as="h2" color="fg.error" id="danger-zone-heading" size="lg">Delete account</Heading>
            <Text color="fg.muted" fontSize="sm">Permanently remove your account and everything in your ledger. You will be asked to confirm first.</Text>
          </Stack>
          <Button colorPalette="red" variant="outline" w={{ base: 'full', sm: 'auto' }} onClick={() => setDeleteOpen(true)}>Delete account…</Button>
        </Stack>
      </Stack>
    </Grid>
    <DeleteAccountDialog open={deleteOpen} requiresPassword={account.authMethods.password} onClose={() => setDeleteOpen(false)} />
  </Stack>
}

function PersonalDetailsPanel({ profile }: { profile: AccountProfile }) {
  const update = useUpdateProfile()
  const feedback = useFeedback()
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: { name: profile.name ?? '' } })
  const nameLength = form.watch('name')?.length ?? 0

  useEffect(() => {
    form.reset({ name: profile.name ?? '' })
  }, [profile.name, form])

  const save = (input: ProfileInput) => update.mutate(input, { onSuccess: () => feedback.show('Profile updated', { status: 'success' }) })

  return (
    <Stack as="section" aria-labelledby="personal-details-heading" bg="bg.panel" borderColor="border" borderRadius="xl" borderWidth="1px" gap="5" p={{ base: '5', md: '7' }}>
      <Stack gap="1">
        <Heading as="h2" id="personal-details-heading" size="lg">Personal details</Heading>
        <Text color="fg.muted" fontSize="sm">Choose how your name appears across CareerLedger.</Text>
      </Stack>
      <form onSubmit={form.handleSubmit(save)} noValidate>
        <Stack gap="4">
          <Field.Root invalid={Boolean(form.formState.errors.name)} required>
            <Field.Label>Display name</Field.Label>
            <Input {...form.register('name')} autoComplete="name" maxLength={displayNameMaxLength} />
            <Flex justify="space-between" gap="3" w="full">
              {form.formState.errors.name ? <Field.ErrorText>{form.formState.errors.name.message}</Field.ErrorText> : <Field.HelperText>At least 2 characters.</Field.HelperText>}
              <Text aria-hidden color="fg.subtle" fontFamily="mono" fontSize="xs" mt="1.5">{nameLength}/{displayNameMaxLength}</Text>
            </Flex>
          </Field.Root>
          {update.isError && <Text color="fg.error" role="alert">{getApiErrorMessage(update.error, 'Unable to update profile.')}</Text>}
          {update.isSuccess && !form.formState.isDirty && <Text color="fg.success" role="status">Profile updated.</Text>}
          <HStack gap="3">
            <Button colorPalette="brand" disabled={!form.formState.isDirty} loading={update.isPending} type="submit">Save profile</Button>
            {form.formState.isDirty && <Button type="button" variant="ghost" onClick={() => form.reset({ name: profile.name ?? '' })}>Discard changes</Button>}
          </HStack>
        </Stack>
      </form>
    </Stack>
  )
}

function SignInPanel({ profile }: { profile: AccountProfile }) {
  const methods = [
    { label: 'Password', description: 'Sign in with your username and password.', active: profile.authMethods.password, on: 'Enabled', off: 'Not set up' },
    { label: 'Google', description: 'Sign in with your Google account.', active: profile.authMethods.google, on: 'Connected', off: 'Not connected' },
    { label: 'Email verification', description: 'Keeps password recovery available.', active: profile.emailVerified, on: 'Verified', off: 'Unverified' },
  ]
  return (
    <Stack as="section" aria-labelledby="sign-in-heading" bg="bg.panel" borderColor="border" borderRadius="xl" borderWidth="1px" gap="4" p={{ base: '5', md: '7' }}>
      <Stack gap="1">
        <Heading as="h2" id="sign-in-heading" size="lg">Sign-in and security</Heading>
        <Text color="fg.muted" fontSize="sm">How you can get into this account.</Text>
      </Stack>
      <Stack as="ul" gap="0" listStyleType="none" separator={<Separator as="li" aria-hidden />}>
        {methods.map((method) => (
          <Flex as="li" key={method.label} align="center" gap="4" justify="space-between" py="3">
            <Stack gap="0">
              <Text fontWeight="medium">{method.label}</Text>
              <Text color="fg.muted" fontSize="sm">{method.description}</Text>
            </Stack>
            <Badge colorPalette={method.active ? 'green' : 'gray'} flexShrink="0" variant="subtle">{method.active ? method.on : method.off}</Badge>
          </Flex>
        ))}
      </Stack>
    </Stack>
  )
}
