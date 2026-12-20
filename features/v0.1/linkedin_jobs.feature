@v0.1 @api @ui
Feature: Search LinkedIn job postings
  Scenario: Search for LinkedIn jobs
    Given LinkedIn job search is available to my CareerLedger account
    When I open LinkedIn Jobs from the Tools navigation
    And I search by keywords and an optional location
    Then I see matching roles with their companies, locations, and posting ages
    And I can open a posting on LinkedIn
    And searching does not create applications

  Scenario: Move through result pages
    Given a LinkedIn job search has more results
    When I go to the next page
    Then I see the next set of postings for the same search

  Scenario: Filter by date posted
    Given I have searched for LinkedIn jobs
    When I choose to see jobs from the past hour, 24 hours, week, or month
    Then I see the first page of matching postings from that period

  Scenario: Sort the displayed postings by date
    Given I am viewing a page of LinkedIn job results
    When I sort by newest or oldest first
    Then the postings on that page are ordered by date
    And postings without a date appear last

  Scenario: Require keywords
    When I search without entering keywords
    Then I am asked to enter keywords
    And no job search is made

  Scenario: Explain an empty result or recover from an interrupted search
    When a search matches no postings
    Then I see a message that no jobs were found
    When the job search provider is unavailable
    Then I see a search error and can retry

  Scenario: Limit searches to allowed accounts
    Given I am signed in to an account that is not allowed to search LinkedIn jobs
    When I search for LinkedIn jobs
    Then I am told the search is not available for my account
    And no job search is made with the provider
