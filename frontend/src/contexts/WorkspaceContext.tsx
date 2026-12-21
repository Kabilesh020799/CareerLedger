import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { setSelectedWorkspaceId } from '../services/api'
import { useWorkspaces, WorkspaceContext } from '../hooks/useWorkspace'

const storageKey = 'job-tracker-workspace-id'

/** Loads the selected workspace before rendering protected workspace screens. */
export function WorkspaceProvider({ children }: PropsWithChildren) {
  const query = useWorkspaces()
  const client = useQueryClient()
  const [workspaceId, setState] = useState<string | null>(() => localStorage.getItem(storageKey))
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    if (!query.isSuccess || !query.data?.length) return

    const selectedWorkspace = workspaceId && query.data.some(({ workspace }) => workspace.id === workspaceId)
      ? workspaceId
      : query.data[0].workspace.id
    if (selectedWorkspace !== workspaceId) {
      setIsReady(false)
      setState(selectedWorkspace)
      return
    }

    setSelectedWorkspaceId(selectedWorkspace)
    localStorage.setItem(storageKey, selectedWorkspace)
    setIsReady(true)
  }, [query.data, query.isSuccess, workspaceId])

  useEffect(() => {
    if (isReady && workspaceId) void client.invalidateQueries()
  }, [client, isReady, workspaceId])

  const setWorkspaceId = useCallback((id: string) => {
    if (id === workspaceId) return
    setIsReady(false)
    setState(id)
  }, [workspaceId])
  const value = useMemo(() => ({
    workspaceId,
    setWorkspaceId,
    memberships: query.data,
    isLoading: query.isFetching,
    isError: query.isError,
    isReady,
    refetch: query.refetch,
  }), [isReady, query.data, query.isError, query.isFetching, query.refetch, setWorkspaceId, workspaceId])
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}
