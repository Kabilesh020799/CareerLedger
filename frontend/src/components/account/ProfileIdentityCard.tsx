import { Avatar, Badge, Flex, Heading, HStack, Stack, Text } from '@chakra-ui/react'
import { BadgeCheck, CircleAlert, KeyRound, Mail } from 'lucide-react'
import type { AccountProfile } from '../../types/account'
import { getProfileDisplayName } from '../../utils/profileSnapshot'

/** Header card that introduces the signed-in person: avatar, name, handle, email, and how they sign in. */
export function ProfileIdentityCard({ profile }: { profile: AccountProfile }) {
  const displayName = getProfileDisplayName(profile)
  return (
    <Flex
      as="section"
      aria-label="Profile summary"
      align={{ base: 'start', sm: 'center' }}
      bg="bg.panel"
      borderColor="border"
      borderRadius="xl"
      borderWidth="1px"
      direction={{ base: 'column', sm: 'row' }}
      gap={{ base: '4', md: '6' }}
      p={{ base: '5', md: '7' }}
    >
      <Avatar.Root colorPalette="brand" size="2xl" flexShrink="0">
        <Avatar.Fallback name={displayName} />
        {profile.avatarUrl && <Avatar.Image alt="" src={profile.avatarUrl} referrerPolicy="no-referrer" />}
      </Avatar.Root>
      <Stack gap="2" minW="0">
        <Stack gap="0.5">
          <Heading as="h2" fontSize={{ base: 'xl', md: '2xl' }} fontWeight="medium" lineClamp="1">{displayName}</Heading>
          {profile.username && <Text color="fg.muted" fontFamily="mono" fontSize="sm">@{profile.username}</Text>}
        </Stack>
        <HStack color="fg.muted" fontSize="sm" gap="2" wrap="wrap">
          <Mail aria-hidden size={15} />
          <Text wordBreak="break-all">{profile.email}</Text>
          <Badge colorPalette={profile.emailVerified ? 'green' : 'orange'} variant="subtle">
            {profile.emailVerified ? <BadgeCheck aria-hidden size={13} /> : <CircleAlert aria-hidden size={13} />}
            {profile.emailVerified ? 'Verified' : 'Unverified'}
          </Badge>
        </HStack>
        <HStack aria-label="Sign-in methods" as="ul" gap="2" listStyleType="none" wrap="wrap">
          {profile.authMethods.password && <Badge as="li" variant="outline"><KeyRound aria-hidden size={13} />Password</Badge>}
          {profile.authMethods.google && <Badge as="li" variant="outline">Google</Badge>}
        </HStack>
      </Stack>
    </Flex>
  )
}
