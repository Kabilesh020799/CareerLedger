import { Box, Button, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'

type PageHeaderProps = {
  title: string
  description: string
  eyebrow?: string
  action?: { label: string; to: string }
  children?: ReactNode
}

/** Provides consistent hierarchy and responsive actions for top-level pages. */
export function PageHeader({ title, description, eyebrow, action, children }: PageHeaderProps) {
  return (
    <Flex align={{ base: 'stretch', sm: 'end' }} borderBottomWidth="3px" borderColor="border.emphasized" borderStyle="double" direction={{ base: 'column', sm: 'row' }} gap="5" justify="space-between" pb="4">
      <Stack gap="1.5" maxW="3xl">
        {eyebrow && <Text color="fg.subtle" fontSize="xs" fontWeight="semibold" letterSpacing="0.08em" textTransform="uppercase">{eyebrow}</Text>}
        <Heading as="h1" fontSize={{ base: '2xl', md: '3xl' }} fontWeight="medium" letterSpacing="-0.01em">{title}</Heading>
        <Text color="fg.muted" fontSize={{ base: 'sm', md: 'md' }}>{description}</Text>
      </Stack>
      <Box flexShrink="0">
        {action && <Button asChild colorPalette="brand" minH="11" w={{ base: 'full', sm: 'auto' }}><Link to={action.to}><Plus aria-hidden size={18} />{action.label}</Link></Button>}
        {children}
      </Box>
    </Flex>
  )
}
