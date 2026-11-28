import { Flex, Link } from '@chakra-ui/react'
import { NavLink } from 'react-router-dom'

const settingsSections = [
  { label: 'Profile', to: '/profile' },
  { label: 'Notifications', to: '/notifications' },
  { label: 'Team', to: '/team' },
  { label: 'Data', to: '/data' },
]

/** Tab strip that groups the four settings pages into one place in the navigation. */
export function SettingsTabs() {
  return (
    <Flex as="nav" aria-label="Settings sections" borderBottomWidth="1px" borderColor="border" gap="6" overflowX="auto">
      {settingsSections.map((section) => (
        <Link asChild key={section.to} _currentPage={{ color: 'fg', fontWeight: 'semibold', boxShadow: 'inset 0 -2px 0 var(--chakra-colors-brand-solid)' }} _hover={{ color: 'fg', textDecoration: 'none' }} color="fg.muted" fontSize="sm" fontWeight="medium" py="2.5" whiteSpace="nowrap">
          <NavLink to={section.to}>{section.label}</NavLink>
        </Link>
      ))}
    </Flex>
  )
}
