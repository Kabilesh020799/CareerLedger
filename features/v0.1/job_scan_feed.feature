@v0.1 @api @ui
Feature: Browse scanned job postings
  Scenario: Browse jobs from the connected spreadsheet
    Given my CareerLedger account has access to the configured Google Sheets spreadsheet
    When I open Job Scan
    Then I can browse the roles, companies, locations, and dates found from the spreadsheet
    And I can open a posting's source link
    And browsing the jobs does not create applications

  Scenario: Browse each spreadsheet tab separately
    Given the connected spreadsheet has several tabs that list jobs with Company and Role columns
    And it also has chart or dashboard tabs
    When I open Job Scan
    Then I see one tab for each job list, in spreadsheet order, with its number of jobs
    And chart and dashboard tabs are not shown
    When I choose a different tab
    Then I see only that tab's jobs

  Scenario: Read jobs from tabs with different column layouts
    Given one tab uses the columns Date Found, Company, Role, Location, and Source URL
    And another tab uses Date Added, Role, Company, Location & Mode, and a Source URL that shows "View Listing" as a link
    When I open each tab in Job Scan
    Then each job shows its role, company, location, and date
    And each job's posting link opens the linked address

  Scenario: See fit scores where the spreadsheet has them
    Given a tab has a Fit Score column with scores for some jobs
    When I open that tab in Job Scan
    Then each scored job shows its fit score out of 5
    And jobs without a score show no fit score
    And tabs without a Fit Score column show no fit scores and do not offer sorting by fit

  Scenario: Search, filter, and sort jobs within a tab
    Given I am viewing a tab with many jobs in Job Scan
    When I search for words from a role, company, or location
    Then I see only the tab's jobs that match every word
    When I also filter by company or location
    Then I see only the jobs that match the search and the filters
    When nothing matches
    Then I see a message that no jobs match and can clear the search and filters
    When I sort by newest, oldest, highest fit, company, or role
    Then the tab's jobs are listed in that order, with undated or unscored jobs last

  Scenario: Refresh the job list
    Given the connected spreadsheet has changed
    When I refresh Job Scan
    Then I see the updated jobs from the spreadsheet
    And I stay on the tab I had open while it still exists

  Scenario: See live changes while browsing jobs
    Given I am viewing a spreadsheet tab in Job Scan
    When rows are added, edited, or removed in the spreadsheet
    Then the visible job list reflects the changes automatically within about a minute

  Scenario: See an empty spreadsheet or recover from an interrupted connection
    When the connected spreadsheet has no tabs that list jobs
    Then I see a message that no job tabs were found
    When a job tab has no complete job rows
    Then I see an empty message for that tab
    When Google Sheets is unavailable
    Then I see a load error and can retry

  Scenario: See the jobs found today on the dashboard
    Given the connected spreadsheet has jobs dated today in several tabs
    And it also has jobs dated on earlier days
    When I open the dashboard
    Then I see how many jobs were found today and only those jobs
    And the best-fitting jobs are listed first, with unscored jobs after them
    And each job shows its role, company, location, spreadsheet tab, and a link to its posting
    And I see an All tab and one tab for each spreadsheet tab, each with its number of jobs found today
    When I choose one spreadsheet tab
    Then I see only today's jobs from that tab
    And opening Job Scan from the dashboard shows that tab
    When I choose a spreadsheet tab with no jobs found today
    Then I see that the tab has no new jobs today

  Scenario: Understand an empty or unavailable today's job list
    Given no job in the connected spreadsheet is dated today
    When I open the dashboard
    Then I see that no new jobs have been found today yet
    When Google Sheets is unavailable
    Then I see that today's jobs could not be loaded and can retry
    When my account is not connected to Job Scan
    Then the dashboard does not show the jobs found today

  Scenario: Keep the spreadsheet private
    Given I am signed in to an account without access to the configured spreadsheet
    When I request the job list
    Then no spreadsheet data is returned
