import { createContext, useContext } from 'react'
import { useQuery } from '@tanstack/react-query'
import { workspaceService } from '../services/workspace.service'
import { useSession } from './useSession'

export const workspaceQueryKey = ['workspaces'] as const

/** Workspaces the signed-in user belongs to. */
export function useWorkspaces() {
  const session = useSession()
  return useQuery({
    queryKey: workspaceQueryKey,
    queryFn: workspaceService.list,
    enabled: Boolean(session.data?.user),
  })
}

/** Selected workspace state shared by `WorkspaceProvider`. */
export type WorkspaceContextValue = {
  workspaceId: string | null
  setWorkspaceId: (id: string) => void
  memberships: ReturnType<typeof useWorkspaces>['data']
  isLoading: boolean
  isError: boolean
  isReady: boolean
  refetch: () => Promise<unknown>
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

/** Reads the selected workspace; must be rendered inside `WorkspaceProvider`. */
export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('WorkspaceProvider missing')
  return value
}
