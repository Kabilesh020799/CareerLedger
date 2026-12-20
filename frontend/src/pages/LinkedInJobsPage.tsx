import { Alert, Button, Field, Flex, Heading, Input, Link, Stack, Text } from '@chakra-ui/react'
import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { CustomSelect } from '../components/ui/CustomSelect'
import { LoadingSkeleton, Surface } from '../components/ui/LoadingSkeleton'
import { PageHeader } from '../components/ui/PageHeader'
import { useLinkedInJobs } from '../hooks/useLinkedInJobs'
import { linkedInJobsSearchSchema, postedWithinPeriods, type LinkedInJobsSearch } from '../schemas/linkedin-jobs.schema'
import { jobSortOrders, sortLinkedInJobs } from '../utils/linkedInJobs'

const postedOptions = [
  { label: 'Any time', value: 'any' },
  { label: 'Past hour', value: 'hour' },
  { label: 'Past 24 hours', value: 'day' },
  { label: 'Past week', value: 'week' },
  { label: 'Past month', value: 'month' },
]
const sortOptions = [
  { label: 'Most relevant', value: 'relevance' },
  { label: 'Newest first', value: 'newest' },
  { label: 'Oldest first', value: 'oldest' },
]

export function LinkedInJobsPage() {
  // The search lives in the URL so reloads and browser history return to the same results.
  const [searchParams, setSearchParams] = useSearchParams()
  const search = { keywords: searchParams.get('q') ?? '', location: searchParams.get('location') ?? '' }
  const postedWithin = postedWithinPeriods.find((period) => period === searchParams.get('posted'))
  const sortOrder = jobSortOrders.find((order) => order === searchParams.get('sort')) ?? 'relevance'
  const requestedPage = Number(searchParams.get('page'))
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const results = useLinkedInJobs({ ...search, postedWithin }, page)
  const { register, handleSubmit, formState: { errors } } = useForm<LinkedInJobsSearch>({
    resolver: zodResolver(linkedInJobsSearchSchema),
    values: search,
  })
  const unavailable = isAxiosError(results.error) && results.error.response?.status === 404
  const jobs = sortLinkedInJobs(results.data?.jobs ?? [], sortOrder)

  /** Changes only the given URL values; empty values are removed. */
  const updateParams = (changes: Record<string, string>) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      for (const [name, value] of Object.entries(changes)) {
        if (value) next.set(name, value)
        else next.delete(name)
      }
      return next
    })
  }
  const showPage = (nextPage: number) => updateParams({ page: nextPage > 1 ? String(nextPage) : '' })

  return (
    <Stack gap="5">
      <PageHeader title="LinkedIn Jobs" description="Search current LinkedIn postings by keywords and location." />
      <form onSubmit={handleSubmit(({ keywords, location }) => updateParams({ q: keywords, location, page: '' }))} noValidate>
        <Flex align="start" direction={{ base: 'column', md: 'row' }} gap="3">
          <Field.Root invalid={Boolean(errors.keywords)} required>
            <Field.Label>Keywords</Field.Label>
            <Input {...register('keywords')} bg="bg.panel" placeholder="Job title, skill, or company" />
            <Field.ErrorText>{errors.keywords?.message}</Field.ErrorText>
          </Field.Root>
          <Field.Root invalid={Boolean(errors.location)}>
            <Field.Label>Location</Field.Label>
            <Input {...register('location')} bg="bg.panel" placeholder="City, region, or country" />
            <Field.ErrorText>{errors.location?.message}</Field.ErrorText>
          </Field.Root>
          <Button type="submit" colorPalette="brand" loading={results.isFetching} flexShrink="0" mt={{ md: '26px' }} w={{ base: 'full', md: 'auto' }}>Search jobs</Button>
        </Flex>
      </form>
      <Flex direction={{ base: 'column', sm: 'row' }} gap="3">
        <Field.Root maxW={{ sm: '14rem' }}>
          <Field.Label>Date posted</Field.Label>
          <CustomSelect aria-label="Date posted" options={postedOptions} value={postedWithin ?? 'any'} onChange={(value) => updateParams({ posted: value === 'any' ? '' : value, page: '' })} />
        </Field.Root>
        <Field.Root maxW={{ sm: '14rem' }}>
          <Field.Label>Sort by</Field.Label>
          <CustomSelect aria-label="Sort by" options={sortOptions} value={sortOrder} onChange={(value) => updateParams({ sort: value === 'relevance' ? '' : value })} />
          {sortOrder !== 'relevance' && <Field.HelperText>Sorts the jobs on this page.</Field.HelperText>}
        </Field.Root>
      </Flex>

      {!search.keywords && <Text role="status" color="fg.muted">Enter keywords to find LinkedIn jobs.</Text>}
      {results.isLoading && <LoadingSkeleton label="Searching LinkedIn jobs" variant="table" />}
      {results.isError && !results.isFetching && (
        <Alert.Root status={unavailable ? 'info' : 'error'}>
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{unavailable ? 'LinkedIn job search is not available for this account' : 'Unable to search LinkedIn jobs'}</Alert.Title>
          </Alert.Content>
          {!unavailable && <Button size="sm" variant="outline" onClick={() => void results.refetch()}>Try again</Button>}
        </Alert.Root>
      )}
      {results.isSuccess && jobs.length === 0 && <Text role="status">No LinkedIn jobs were found for this search.</Text>}
      {results.isSuccess && jobs.length > 0 && (
        <Surface>
          <Stack as="ul" gap="0" listStyleType="none" m="0" p="0" aria-label="LinkedIn jobs">
            {jobs.map((job) => (
              <Flex as="li" key={job.id} align={{ base: 'start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }}
                gap="3" justify="space-between" px="4" py="3" borderBottomWidth="1px" borderColor="border" _last={{ borderBottomWidth: '0' }}>
                <Stack gap="1" minW="0">
                  <Heading as="h2" size="md">{job.title}</Heading>
                  <Text color="fg.muted">{[job.company, job.location, job.postedAgo ?? job.postedOn].filter(Boolean).join(' · ')}</Text>
                </Stack>
                {job.url && <Link href={job.url} target="_blank" rel="noopener noreferrer" color="brand.fg" flexShrink="0" aria-label={`Open ${job.title}${job.company ? ` at ${job.company}` : ''} on LinkedIn`}>Open on LinkedIn</Link>}
              </Flex>
            ))}
          </Stack>
        </Surface>
      )}
      {results.isSuccess && (page > 1 || results.data.hasNextPage) && (
        <Flex align="center" justify="space-between" gap="3" wrap="wrap">
          <Text color="fg.muted" fontSize="sm">Page {page}</Text>
          <Flex gap="2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => showPage(page - 1)}>Previous page</Button>
            <Button variant="outline" size="sm" disabled={!results.data.hasNextPage} onClick={() => showPage(page + 1)}>Next page</Button>
          </Flex>
        </Flex>
      )}
    </Stack>
  )
}
